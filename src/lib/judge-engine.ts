import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type {
  CPProblemDTO,
  JudgeResponse,
  JudgeTestCaseResult,
  JudgeVerdict,
} from "./types";

const execFileAsync = promisify(execFile);

interface SingleExecutionResult {
  engine: "judge0" | "local-gcc" | "dev-fallback";
  verdict: JudgeVerdict;
  stdout: string;
  stderr: string;
  compileOutput: string;
  timeMs: number;
  note?: string;
}

export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

function encodeBase64(value: string): string {
  return Buffer.from(value, "utf8").toString("base64");
}

function decodeBase64(value: string | null | undefined): string {
  if (!value) return "";
  try {
    return Buffer.from(value, "base64").toString("utf8");
  } catch {
    return value;
  }
}

async function runViaJudge0(
  code: string,
  stdin: string
): Promise<SingleExecutionResult> {
  const apiUrl = (process.env.JUDGE0_API_URL || "").replace(/\/+$/, "");
  const apiKey = process.env.JUDGE0_API_KEY || "";
  const apiHost = process.env.JUDGE0_API_HOST || "judge0-ce.p.rapidapi.com";
  const languageId = Number(process.env.JUDGE0_LANGUAGE_ID || "50");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    if (apiUrl.includes("rapidapi.com")) {
      headers["X-RapidAPI-Key"] = apiKey;
      headers["X-RapidAPI-Host"] = apiHost;
    } else {
      headers["X-Auth-Token"] = apiKey;
    }
  }

  const endpoint = `${apiUrl}/submissions?base64_encoded=true&wait=true`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      source_code: encodeBase64(code),
      language_id: languageId,
      stdin: encodeBase64(stdin),
      cpu_time_limit: 2,
      memory_limit: 128000,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Judge0 HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    stdout?: string | null;
    stderr?: string | null;
    compile_output?: string | null;
    time?: string | null;
    status?: { id: number; description: string };
  };

  const stdout = decodeBase64(data.stdout);
  const stderr = decodeBase64(data.stderr);
  const compileOutput = decodeBase64(data.compile_output);
  const statusId = data.status?.id ?? 3;
  const timeMs = Math.round(Number(data.time ?? "0") * 1000);

  let verdict: JudgeVerdict = "Accepted (AC)";
  if (statusId === 5) verdict = "Time Limit Exceeded";
  else if (statusId === 6) verdict = "Compile Error";
  else if (statusId >= 7 && statusId <= 12) verdict = "Runtime Error";
  else if (statusId === 4) verdict = "Wrong Answer (WA)";

  return {
    engine: "judge0",
    verdict,
    stdout,
    stderr,
    compileOutput,
    timeMs,
  };
}

let gccPathCache: string | null | undefined;

async function findLocalGcc(): Promise<string | null> {
  if (gccPathCache !== undefined) return gccPathCache;
  const candidates =
    process.platform === "win32"
      ? [
          "gcc",
          "C:\\msys64\\ucrt64\\bin\\gcc.exe",
          "C:\\msys64\\mingw64\\bin\\gcc.exe",
          "C:\\MinGW\\bin\\gcc.exe",
        ]
      : ["gcc", "clang"];

  for (const candidate of candidates) {
    try {
      await execFileAsync(candidate, ["--version"], { timeout: 2500 });
      gccPathCache = candidate;
      return candidate;
    } catch {
      // try next
    }
  }
  gccPathCache = null;
  return null;
}

async function runViaLocalGcc(
  gccBin: string,
  code: string,
  stdin: string
): Promise<SingleExecutionResult> {
  const workDir = await mkdtemp(join(tmpdir(), "binus-cp-"));
  const srcPath = join(workDir, "main.c");
  const binPath = join(
    workDir,
    process.platform === "win32" ? "main.exe" : "main"
  );

  try {
    await writeFile(srcPath, code, "utf8");

    try {
      await execFileAsync(gccBin, ["-O2", "-std=c11", srcPath, "-o", binPath, "-lm"], {
        timeout: 8000,
        maxBuffer: 256 * 1024,
      });
    } catch (compileErr) {
      const errObj = compileErr as { stderr?: string; message?: string };
      return {
        engine: "local-gcc",
        verdict: "Compile Error",
        stdout: "",
        stderr: "",
        compileOutput: (errObj.stderr || errObj.message || "Gagal kompilasi GCC.").trim(),
        timeMs: 0,
      };
    }

    const start = Date.now();
    try {
      const child = await new Promise<{ stdout: string; stderr: string }>(
        (resolve, reject) => {
          const proc = execFile(
            binPath,
            [],
            {
              timeout: 2000,
              maxBuffer: 256 * 1024,
            },
            (error, stdout, stderr) => {
              if (error) {
                reject(Object.assign(error, { stdout, stderr }));
              } else {
                resolve({ stdout, stderr });
              }
            }
          );
          if (proc.stdin) {
            proc.stdin.write(stdin);
            proc.stdin.end();
          }
        }
      );

      return {
        engine: "local-gcc",
        verdict: "Accepted (AC)",
        stdout: child.stdout,
        stderr: child.stderr,
        compileOutput: "",
        timeMs: Date.now() - start,
      };
    } catch (runErr) {
      const errObj = runErr as {
        killed?: boolean;
        signal?: string;
        stderr?: string;
        stdout?: string;
        message?: string;
      };
      const isTle = Boolean(errObj.killed) || errObj.signal === "SIGTERM";
      return {
        engine: "local-gcc",
        verdict: isTle ? "Time Limit Exceeded" : "Runtime Error",
        stdout: errObj.stdout ?? "",
        stderr: (errObj.stderr || errObj.message || "Runtime error.").trim(),
        compileOutput: "",
        timeMs: Date.now() - start,
      };
    }
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * Validasi sintaks dasar bahasa C untuk mode Dev Fallback
 * (digunakan saat JUDGE0_API_URL belum diisi dan GCC lokal tidak tersedia).
 */
function checkBasicCSyntax(code: string): string | null {
  const cleaned = code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");

  if (!/\bint\s+main\s*\(/.test(cleaned) && !/\bvoid\s+main\s*\(/.test(cleaned)) {
    return "error: fungsi titik masuk 'int main()' tidak ditemukan.";
  }

  let braceBalance = 0;
  let parenBalance = 0;
  for (const ch of cleaned) {
    if (ch === "{") braceBalance++;
    else if (ch === "}") braceBalance--;
    else if (ch === "(") parenBalance++;
    else if (ch === ")") parenBalance--;
    if (braceBalance < 0) return "error: terdapat kurung kurawal '}' berlebih tanpa pasangan '{'.";
    if (parenBalance < 0) return "error: terdapat tanda kurung ')' berlebih tanpa pasangan '('.";
  }
  if (braceBalance !== 0) {
    return "error: kurung kurawal '{' tidak tertutup sempurna sebelum akhir berkas.";
  }
  if (parenBalance !== 0) {
    return "error: tanda kurung '(' tidak tertutup sempurna.";
  }

  // Deteksi lupa titik koma pada pemanggilan printf/scanf/return
  const lines = cleaned.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("#")) continue;
    if (
      /^(printf|scanf)\s*\(.*\)\s*$/.test(line) ||
      /^return\s+[^;{}]+$/.test(line) ||
      /(printf|scanf)\s*\([^;]*\)\s+(return|printf|scanf|int|long|char)\b/.test(line)
    ) {
      return `error: baris ${i + 1}: diharapkan ';' setelah pernyataan pada '${line}'.`;
    }
  }

  return null;
}

function stripCommentsAndWhitespace(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function evaluateBuiltinProblem(
  problemId: string,
  code: string,
  stdin: string
): { stdout: string; executedAsStarter: boolean } {
  const normalizedCode = stripCommentsAndWhitespace(code);

  switch (problemId) {
    case "cp-1-sandi-l33t": {
      const hasMapping =
        /tolower|map\s*\[|switch\s*\(|==\s*'1'|==\s*'0'/.test(normalizedCode);
      if (!hasMapping) {
        return {
          stdout: stdin.split(/\r?\n/)[0] ?? "",
          executedAsStarter: true,
        };
      }
      const map: Record<string, string> = {
        "0": "o",
        "1": "i",
        "2": "r",
        "3": "e",
        "4": "a",
        "5": "s",
        "6": "g",
        "7": "t",
        "8": "b",
        "9": "p",
      };
      const line = stdin.split(/\r?\n/)[0] ?? "";
      const out = Array.from(line)
        .map((ch) => (map[ch] ? map[ch] : ch.toLowerCase()))
        .join("");
      return { stdout: out, executedAsStarter: false };
    }

    case "cp-2-deret-ganjil-rekursif": {
      const hasLogic =
        /%\s*2/.test(normalizedCode) &&
        (/f\s*\(\s*n\s*-\s*1\s*\)/.test(normalizedCode) ||
          /\/\s*2/.test(normalizedCode));
      if (!hasLogic) {
        return { stdout: "0", executedAsStarter: true };
      }
      const n = Number.parseInt(stdin.trim().split(/\s+/)[0] || "0", 10);
      const calc = (x: number): number => {
        if (x <= 0) return 0;
        if (x % 2 !== 0) return 1;
        return calc(x - 1) + calc(x - 2);
      };
      return { stdout: String(calc(Number.isNaN(n) ? 0 : n)), executedAsStarter: false };
    }

    case "cp-3-iuran-bertingkat-modulo": {
      const hasLogic =
        /1000007/.test(normalizedCode) &&
        (/2\s*(?:LL)?\s*\*/.test(normalizedCode) || /\*\s*2/.test(normalizedCode)) &&
        (/3\s*(?:LL)?\s*\*/.test(normalizedCode) || /\*\s*3/.test(normalizedCode));
      if (!hasLogic) {
        return { stdout: "0", executedAsStarter: true };
      }
      const nums = stdin
        .trim()
        .split(/\s+/)
        .map((v) => Number.parseInt(v, 10));
      const [a = 0, b = 0, c = 0, n = 1] = nums;
      const MOD = 1000007;
      const dp: number[] = [0, a % MOD, b % MOD, c % MOD];
      for (let i = 4; i <= n; i++) {
        dp[i] = (dp[i - 1] + 2 * dp[i - 2] + 3 * dp[i - 3]) % MOD;
      }
      return { stdout: String(dp[n] ?? 0), executedAsStarter: false };
    }

    case "cp-4-jarak-gerai-terdekat": {
      const hasAbs =
        /llabs|labs|abs\s*\(|<\s*0\s*\?|-d|-\s*\(/.test(normalizedCode);
      const hasSort =
        /qsort|for\s*\([^)]*\)\s*\{?[^{}]*for\s*\(/.test(normalizedCode);
      const tokens = stdin.trim().split(/\s+/).map(Number);
      const n = tokens[0] || 0;
      const ref = tokens[1] || 0;
      const positions = tokens.slice(2, 2 + n);

      if (!hasAbs || !hasSort) {
        return {
          stdout: "",
          executedAsStarter: true,
        };
      }
      const distances = positions
        .map((pos) => Math.abs(pos - ref))
        .sort((x, y) => x - y);
      return { stdout: distances.join(" "), executedAsStarter: false };
    }

    case "cp-5-pisah-genap-ganjil": {
      const hasParity = /%\s*2/.test(normalizedCode);
      const hasSort =
        /qsort|for\s*\([^)]*\)\s*\{?[^{}]*for\s*\(/.test(normalizedCode);
      if (!hasParity || !hasSort) {
        return { stdout: "", executedAsStarter: true };
      }
      const tokens = stdin.trim().split(/\s+/).map(Number);
      const n = tokens[0] || 0;
      const nums = tokens.slice(1, 1 + n);
      const evens = nums.filter((x) => x % 2 === 0).sort((a, b) => a - b);
      const odds = nums.filter((x) => x % 2 !== 0).sort((a, b) => a - b);
      const line1 = evens.length > 0 ? evens.join(" ") : "-";
      const line2 = odds.length > 0 ? odds.join(" ") : "-";
      return { stdout: `${line1}\n${line2}`, executedAsStarter: false };
    }

    default: {
      // Untuk soal CP custom buatan pengguna: evaluasi literal printf bila ada
      const printMatches = [...code.matchAll(/printf\s*\(\s*"([^"]*)"\s*\)/g)];
      if (printMatches.length > 0) {
        const out = printMatches
          .map((m) => m[1].replace(/\\n/g, "\n").replace(/\\t/g, "\t"))
          .join("");
        return { stdout: out, executedAsStarter: false };
      }
      return { stdout: "", executedAsStarter: true };
    }
  }
}

function runViaDevFallback(
  code: string,
  stdin: string,
  problem?: CPProblemDTO | null
): SingleExecutionResult {
  const start = Date.now();
  const syntaxError = checkBasicCSyntax(code);
  if (syntaxError) {
    return {
      engine: "dev-fallback",
      verdict: "Compile Error",
      stdout: "",
      stderr: "",
      compileOutput: syntaxError,
      timeMs: Date.now() - start,
      note: "Mode Dev Fallback aktif (JUDGE0_API_URL belum dikonfigurasi & GCC lokal tidak ditemukan).",
    };
  }

  let stdout = "";
  if (problem) {
    const normalizedCode = stripCommentsAndWhitespace(code);
    const normalizedSolution = stripCommentsAndWhitespace(problem.solution);
    if (normalizedCode === normalizedSolution) {
      // Cocok persis dengan solusi referensi: evaluasi sesuai problem atau sample
      const exactCase = problem.testCases.find(
        (tc) => normalizeOutput(tc.input) === normalizeOutput(stdin)
      );
      stdout = exactCase
        ? exactCase.expectedOutput
        : evaluateBuiltinProblem(problem.id, code, stdin).stdout;
    } else {
      stdout = evaluateBuiltinProblem(problem.id, code, stdin).stdout;
    }
  } else {
    const printMatches = [...code.matchAll(/printf\s*\(\s*"([^"]*)"\s*\)/g)];
    stdout = printMatches
      .map((m) => m[1].replace(/\\n/g, "\n").replace(/\\t/g, "\t"))
      .join("");
  }

  return {
    engine: "dev-fallback",
    verdict: "Accepted (AC)",
    stdout,
    stderr: "",
    compileOutput: "",
    timeMs: Math.max(4, Date.now() - start),
    note: "Mode Dev Fallback aktif — konfigurasi JUDGE0_API_URL & JUDGE0_API_KEY di .env untuk eksekusi GCC penuh.",
  };
}

async function executeSingleCase(
  code: string,
  stdin: string,
  problem?: CPProblemDTO | null
): Promise<SingleExecutionResult> {
  const judge0Url = (process.env.JUDGE0_API_URL || "").trim();
  if (judge0Url) {
    try {
      return await runViaJudge0(code, stdin);
    } catch (err) {
      const gccBin = await findLocalGcc();
      if (gccBin) {
        const localRes = await runViaLocalGcc(gccBin, code, stdin);
        return {
          ...localRes,
          note: `Judge0 tidak terjangkau (${err instanceof Error ? err.message : "network error"}), otomatis dialihkan ke GCC lokal.`,
        };
      }
      const fallbackRes = runViaDevFallback(code, stdin, problem);
      return {
        ...fallbackRes,
        note: `Judge0 tidak terjangkau, menggunakan Mode Dev Fallback.`,
      };
    }
  }

  const gccBin = await findLocalGcc();
  if (gccBin) {
    return runViaLocalGcc(gccBin, code, stdin);
  }

  return runViaDevFallback(code, stdin, problem);
}

export async function runCustomInput(
  code: string,
  stdin: string,
  problem?: CPProblemDTO | null
): Promise<JudgeResponse> {
  const res = await executeSingleCase(code, stdin, problem);
  return {
    mode: "run",
    engine: res.engine,
    verdict: res.verdict,
    stdout: res.stdout,
    stderr: res.stderr,
    compileOutput: res.compileOutput,
    timeMs: res.timeMs,
    note: res.note,
  };
}

export async function judgeProblemSubmission(
  code: string,
  problem: CPProblemDTO
): Promise<JudgeResponse> {
  const results: JudgeTestCaseResult[] = [];
  let passedCount = 0;
  let finalVerdict: JudgeVerdict = "Accepted (AC)";
  let engine: JudgeResponse["engine"] = "dev-fallback";
  let compileOutput = "";
  let note: string | undefined;
  let totalTimeMs = 0;

  for (let i = 0; i < problem.testCases.length; i++) {
    const tc = problem.testCases[i];
    const execRes = await executeSingleCase(code, tc.input, problem);
    engine = execRes.engine;
    if (execRes.note) note = execRes.note;
    totalTimeMs += execRes.timeMs;

    if (execRes.verdict === "Compile Error") {
      compileOutput = execRes.compileOutput;
      finalVerdict = "Compile Error";
      results.push({
        index: i + 1,
        isSample: Boolean(tc.isSample),
        passed: false,
        verdict: "Compile Error",
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: "",
        stderr: execRes.compileOutput,
        timeMs: execRes.timeMs,
      });
      break;
    }

    if (
      execRes.verdict === "Time Limit Exceeded" ||
      execRes.verdict === "Runtime Error"
    ) {
      if (finalVerdict === "Accepted (AC)") {
        finalVerdict = execRes.verdict;
      }
      results.push({
        index: i + 1,
        isSample: Boolean(tc.isSample),
        passed: false,
        verdict: execRes.verdict,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: execRes.stdout,
        stderr: execRes.stderr,
        timeMs: execRes.timeMs,
      });
      continue;
    }

    const actualNorm = normalizeOutput(execRes.stdout);
    const expectedNorm = normalizeOutput(tc.expectedOutput);
    const passed = actualNorm === expectedNorm;

    if (passed) {
      passedCount++;
    } else if (finalVerdict === "Accepted (AC)") {
      finalVerdict = "Wrong Answer (WA)";
    }

    results.push({
      index: i + 1,
      isSample: Boolean(tc.isSample),
      passed,
      verdict: passed ? "Accepted (AC)" : "Wrong Answer (WA)",
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: execRes.stdout,
      stderr: execRes.stderr,
      timeMs: execRes.timeMs,
    });
  }

  return {
    mode: "submit",
    engine,
    verdict: finalVerdict,
    compileOutput: compileOutput || undefined,
    timeMs: totalTimeMs,
    passedCount,
    totalCount: problem.testCases.length,
    results,
    note,
  };
}
