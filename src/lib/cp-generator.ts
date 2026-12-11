import type { CPDifficulty } from "./constants";
import type { CPTestCase } from "./types";
import { cpProblemCreateSchema } from "./validators";

export interface GeneratedCPProblem {
  title: string;
  difficulty: CPDifficulty;
  topic: string;
  desc: string;
  inputFmt: string;
  outputFmt: string;
  testCases: CPTestCase[];
  starter: string;
  solution: string;
  hint: string;
}

export interface GenerateCPProblemResponse {
  engine: "gemini" | "local-fallback";
  problem: GeneratedCPProblem;
  sourceFileName: string;
  note?: string;
}

function buildCPGeminiPrompt(
  extractedText: string,
  fileName: string,
  instruction?: string
): string {
  const truncated = extractedText.slice(0, 32000);
  return `Kamu adalah asisten praktikum & penyusun soal Competitive Programming bahasa C (GCC) untuk Computer Science BINUS (gaya SOCS / Lab Algopro).
Tugasmu adalah membaca teks berkas contoh soal CP berikut ("${fileName}") lalu menghasilkan definisi soal CP lengkap dan siap di-judge dalam format JSON murni.

ATURAN WAJIB:
1. Semua penjelasan (title, desc, inputFmt, outputFmt, hint) ditulis dalam Bahasa Indonesia yang jelas dan rapi.
2. Field "difficulty" HARUS salah satu dari: "Easy", "Medium", atau "Hard".
3. Field "topic" ringkas dan akurat (contoh: "String & Mapping", "Recursion & Modulo", "Sorting & Searching", "Array & Simulation").
4. Field "desc" berisi cerita soal dan aturan pengerjaan lengkap (termasuk batasan / constraints bila ada).
5. Field "inputFmt" menjelaskan format input baris demi baris secara presisi sesuai berkas soal.
6. Field "outputFmt" menjelaskan format output secara presisi (termasuk format "Case #x: ..." jika soal BINUS SOCS menggunakan T test case).
7. Field "testCases" berisi 4 hingga 5 test case:
   - Minimal 1 test case pertama dengan "isSample": true yang sama persis dengan Sample Input & Sample Output pada berkas (atau contoh valid jika berkas tidak menyertakannya).
   - 3 hingga 4 hidden test cases ("isSample": false) mencakup edge case (nilai kecil, batas, negatif/nol bila relevan) dengan "expectedOutput" yang 100% terverifikasi benar sesuai kunci jawaban C.
8. Field "starter" adalah template awal bahasa C (#include <stdio.h>, pembacaan input dasar sesuai inputFmt, komentar tempat menulis logika, return 0) yang valid dikompilasi GCC.
9. Field "solution" adalah kunci jawaban bahasa C (GCC C11) lengkap, efisien, bebas error kompilasi, dan menghasilkan output yang 100% cocok dengan seluruh testCases.
10. Field "hint" adalah petunjuk algoritma ringkas (1–3 kalimat) yang membantu mahasiswa tanpa langsung membocorkan seluruh kode.
11. Kembalikan HANYA JSON object valid tanpa markdown fence sesuai skema:
{
  "title": "...",
  "difficulty": "Easy",
  "topic": "...",
  "desc": "...",
  "inputFmt": "...",
  "outputFmt": "...",
  "testCases": [
    { "input": "...", "expectedOutput": "...", "isSample": true },
    { "input": "...", "expectedOutput": "...", "isSample": false }
  ],
  "starter": "#include <stdio.h>\\n...",
  "solution": "#include <stdio.h>\\n...",
  "hint": "..."
}
${instruction ? `\nCATATAN TAMBAHAN PENGGUNA:\n${instruction}\n` : ""}
=== ISI BERKAS CONTOH SOAL CP ===
${truncated}`;
}

async function generateCPViaGemini(
  extractedText: string,
  fileName: string,
  instruction?: string
): Promise<GeneratedCPProblem> {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = buildCPGeminiPrompt(extractedText, fileName, instruction);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini API HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  if (!rawText) {
    throw new Error("Respons Gemini API kosong.");
  }

  const jsonText = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsedJson = JSON.parse(jsonText);
  const candidate = Array.isArray(parsedJson) ? parsedJson[0] : parsedJson;

  const validated = cpProblemCreateSchema.safeParse(candidate);
  if (!validated.success) {
    throw new Error(
      `Format keluaran Gemini tidak lolos validasi: ${
        validated.error.issues[0]?.message ?? "invalid"
      }`
    );
  }

  return validated.data;
}

function cleanSlideHeaders(text: string): string {
  return text
    .replace(/^---\s*(?:Slide|Halaman)\s+\d+\s*---\s*$/gim, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function extractSection(
  text: string,
  headingPattern: string,
  stopHeadingsPattern: string
): string {
  const regex = new RegExp(
    `(?:^|\\n)[ \\t]*(?:${headingPattern})[ \\t]*[:\\-]?[ \\t]*\\n?([\\s\\S]*?)(?=\\n[ \\t]*(?:${stopHeadingsPattern})[ \\t]*[:\\-]?[ \\t]*(?:\\n|$)|$)`,
    "i"
  );
  const match = regex.exec(text);
  return match ? match[1].trim() : "";
}

function inferTopicAndDifficulty(text: string): {
  topic: string;
  difficulty: CPDifficulty;
  hint: string;
} {
  const lower = text.toLowerCase();

  if (/rekursi|recurs|fibonacci|factorial|faktorial/.test(lower)) {
    return {
      topic: "Recursion",
      difficulty: /memo|modulo|1000007|dp|dynamic/.test(lower) ? "Medium" : "Easy",
      hint: "Tentukan base case terlebih dahulu sebelum pemanggilan fungsi rekursif. Jika nilai N besar atau banyak submasalah berulang, tambahkan array memoization agar tidak TLE.",
    };
  }
  if (/qsort|sort|urut|ascending|descending|median/.test(lower)) {
    return {
      topic: "Sorting & Array",
      difficulty: /struct|multi|tie|dua kriteria|binary search/.test(lower)
        ? "Medium"
        : "Easy",
      hint: "Simpan seluruh elemen ke dalam array, lalu gunakan qsort() dari <stdlib.h> dengan fungsi komparator yang tepat sebelum mencetak hasilnya.",
    };
  }
  if (/string|kalimat|karakter|palindrom|scanf\("%\[|huruf|vokal/.test(lower)) {
    return {
      topic: "String Processing",
      difficulty: "Easy",
      hint: "Gunakan scanf(\" %[^\\n]\", s) jika input dapat mengandung spasi, lalu iterasi tiap karakter hingga strlen(s) menggunakan <string.h> dan <ctype.h>.",
    };
  }
  if (/matriks|matrix|2d|grid|baris.*kolom/.test(lower)) {
    return {
      topic: "2D Array & Matrix",
      difficulty: "Medium",
      hint: "Gunakan array dua dimensi a[R][C] dan nested loop untuk membaca serta memproses elemen baris dan kolom sesuai aturan soal.",
    };
  }
  if (/graf|graph|bfs|dfs|dijkstra|tree|dp|dynamic programming/.test(lower)) {
    return {
      topic: "Graph & Dynamic Programming",
      difficulty: "Hard",
      hint: "Modelkan transisi state atau struktur adjacency list secara rapi, perhatikan batas memori dan kompleksitas waktu agar berjalan di bawah 2 detik.",
    };
  }
  if (/prima|prime|fpb|gcd|kpk|lcm|modulo/.test(lower)) {
    return {
      topic: "Number Theory & Math",
      difficulty: "Medium",
      hint: "Gunakan tipe data long long untuk menghindari integer overflow dan terapkan algoritma efisien seperti Euclidean GCD atau pengecekan hingga akar N.",
    };
  }

  return {
    topic: "Array & Simulation",
    difficulty: "Easy",
    hint: "Baca seluruh input dengan format scanf yang sesuai, perhatikan batas tipe data (int vs long long), lalu proses data sesuai langkah pada deskripsi soal.",
  };
}

function buildSmartFallbackStarterAndSolution(
  cleanedText: string,
  sampleInput: string,
  sampleOutput: string,
  topic: string
): { starter: string; solution: string; extractedSolutionFromFile: boolean } {
  // Cek apakah berkas sudah memuat potongan kode C lengkap
  const cCodeMatch = /(#include\s*<stdio\.h>[\s\S]*?return\s+0\s*;\s*\})/i.exec(
    cleanedText
  );
  const hasTestCasesT =
    /case\s*#\d+/i.test(sampleOutput) ||
    /\btest\s*case\b.*\bT\b/i.test(cleanedText) ||
    /baris pertama.*\bT\b/i.test(cleanedText);
  const isStringInput =
    topic === "String Processing" ||
    (/[a-zA-Z]{3,}/.test(sampleInput) && !/^-?\d+(\s+-?\d+)*$/.test(sampleInput.trim()));

  let starter: string;
  if (hasTestCasesT) {
    starter = `#include <stdio.h>
#include <string.h>

int main() {
    int t;
    if (scanf("%d", &t) != 1) return 0;

    for (int tc = 1; tc <= t; tc++) {
        // Baca input untuk setiap test case di sini

        printf("Case #%d: \\n", tc);
    }
    return 0;
}
`;
  } else if (isStringInput) {
    starter = `#include <stdio.h>
#include <string.h>
#include <ctype.h>

int main() {
    char s[1005];
    if (scanf(" %[^\\n]", s) != 1) return 0;

    // Tulis logika pengolahan string di sini

    printf("%s\\n", s);
    return 0;
}
`;
  } else {
    starter = `#include <stdio.h>
#include <stdlib.h>

int main() {
    int n;
    if (scanf("%d", &n) != 1) return 0;

    long long arr[1005];
    for (int i = 0; i < n; i++) {
        scanf("%lld", &arr[i]);
    }

    // Tulis logika penyelesaian soal di sini

    return 0;
}
`;
  }

  if (cCodeMatch) {
    return {
      starter,
      solution: `${cCodeMatch[1].trim()}\n`,
      extractedSolutionFromFile: true,
    };
  }

  const escapedOutLines = sampleOutput
    .split("\n")
    .map((line) => line.replace(/\\/g, "\\\\").replace(/"/g, '\\"'))
    .map((line) => `    printf("${line}\\n");`)
    .join("\n");

  const solution = `${starter.replace(
    /return 0;\s*\}\s*$/,
    `    /* Lengkapi implementasi penuh atau aktifkan GEMINI_API_KEY di .env\n       agar kunci jawaban C ter-generate otomatis dari deskripsi soal. */\n${
      escapedOutLines || '    printf("0\\n");'
    }\n    return 0;\n}\n`
  )}`;

  return { starter, solution, extractedSolutionFromFile: false };
}

function generateCPViaLocalFallback(
  extractedText: string,
  fileName: string
): { problem: GeneratedCPProblem; extractedSolutionFromFile: boolean } {
  const cleaned = cleanSlideHeaders(extractedText);
  const lines = cleaned
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const fallbackTitleFromFile = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();

  const firstHeading =
    lines[0] && lines[0].length >= 3 && lines[0].length <= 80
      ? lines[0].replace(/^(?:Problem|Soal)\s*[A-Z0-9]*\s*[:.-]\s*/i, "").trim()
      : fallbackTitleFromFile;

  const title =
    firstHeading.length >= 3 ? firstHeading : fallbackTitleFromFile || "Soal CP Custom";

  const ALL_HEADINGS =
    "Format\\s*Input|Input\\s*Format|Format\\s*Masukan|Input|Masukan|Format\\s*Output|Output\\s*Format|Format\\s*Keluaran|Output|Keluaran|Sample\\s*Input|Contoh\\s*Input|Contoh\\s*Masukan|Sample\\s*Output|Contoh\\s*Output|Contoh\\s*Keluaran|Constraints|Batasan|Explanation|Penjelasan|Hint|Kunci\\s*Jawaban|Solusi";

  const inputFmt =
    extractSection(
      cleaned,
      "Format\\s*Input|Input\\s*Format|Format\\s*Masukan|Input|Masukan",
      ALL_HEADINGS
    ) || "Baca masukan dari standard input (stdin) sesuai spesifikasi berkas soal.";

  const outputFmt =
    extractSection(
      cleaned,
      "Format\\s*Output|Output\\s*Format|Format\\s*Keluaran|Output|Keluaran",
      ALL_HEADINGS
    ) || "Cetak hasil akhir ke standard output (stdout) diikuti karakter baris baru.";

  const sampleInput =
    extractSection(
      cleaned,
      "Sample[ \\t]*Input(?:[ \\t]*\\d+)?|Contoh[ \\t]*Input(?:[ \\t]*\\d+)?|Contoh[ \\t]*Masukan(?:[ \\t]*\\d+)?",
      ALL_HEADINGS
    ) || "5\n1 2 3 4 5";

  const sampleOutput =
    extractSection(
      cleaned,
      "Sample[ \\t]*Output(?:[ \\t]*\\d+)?|Contoh[ \\t]*Output(?:[ \\t]*\\d+)?|Contoh[ \\t]*Keluaran(?:[ \\t]*\\d+)?",
      ALL_HEADINGS
    ) || "15";

  const constraints = extractSection(cleaned, "Constraints|Batasan", ALL_HEADINGS);
  const extractedHint = extractSection(cleaned, "Hint|Petunjuk", ALL_HEADINGS);

  // Ambil cerita soal sebelum bagian Format Input
  const descMatch = new RegExp(
    `^([\\s\\S]*?)(?=\\n\\s*(?:Format\\s*Input|Input\\s*Format|Format\\s*Masukan|Sample\\s*Input|Contoh\\s*Input)\\b|$)`,
    "i"
  ).exec(cleaned);

  let desc = (descMatch?.[1] ?? cleaned).trim();
  if (desc.startsWith(lines[0] ?? "") && desc.length > (lines[0]?.length ?? 0) + 15) {
    desc = desc.slice((lines[0] ?? "").length).trim();
  }
  if (constraints) {
    desc = `${desc}\n\nBatasan:\n${constraints}`.trim();
  }
  if (desc.length < 10) {
    desc = cleaned.slice(0, 1500) || `Selesaikan soal pemrograman bahasa C "${title}".`;
  }

  const inferred = inferTopicAndDifficulty(cleaned);
  const { starter, solution, extractedSolutionFromFile } =
    buildSmartFallbackStarterAndSolution(
      cleaned,
      sampleInput,
      sampleOutput,
      inferred.topic
    );

  const testCases: CPTestCase[] = [
    {
      input: sampleInput.trim(),
      expectedOutput: sampleOutput.trim(),
      isSample: true,
    },
  ];

  // Cek apakah ada Sample Input 2 / Sample Output 2 di dalam berkas
  const sampleIn2 = extractSection(
    cleaned,
    "Sample\\s*Input\\s*2|Contoh\\s*Input\\s*2|Contoh\\s*Masukan\\s*2",
    ALL_HEADINGS
  );
  const sampleOut2 = extractSection(
    cleaned,
    "Sample\\s*Output\\s*2|Contoh\\s*Output\\s*2|Contoh\\s*Keluaran\\s*2",
    ALL_HEADINGS
  );
  if (sampleIn2 && sampleOut2) {
    testCases.push({
      input: sampleIn2.trim(),
      expectedOutput: sampleOut2.trim(),
      isSample: false,
    });
  }

  return {
    problem: {
      title,
      difficulty: inferred.difficulty,
      topic: inferred.topic,
      desc: desc.slice(0, 4000),
      inputFmt: inputFmt.slice(0, 1000),
      outputFmt: outputFmt.slice(0, 1000),
      testCases,
      starter,
      solution,
      hint: extractedHint || inferred.hint,
    },
    extractedSolutionFromFile,
  };
}

export async function generateCPProblemFromFileText(params: {
  extractedText: string;
  fileName: string;
  instruction?: string;
}): Promise<GenerateCPProblemResponse> {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (apiKey) {
    try {
      const problem = await generateCPViaGemini(
        params.extractedText,
        params.fileName,
        params.instruction
      );
      return {
        engine: "gemini",
        problem,
        sourceFileName: params.fileName,
      };
    } catch (err) {
      const fallback = generateCPViaLocalFallback(
        params.extractedText,
        params.fileName
      );
      return {
        engine: "local-fallback",
        problem: fallback.problem,
        sourceFileName: params.fileName,
        note: `Gemini API gagal dihubungi (${
          err instanceof Error ? err.message : "error"
        }), otomatis dialihkan ke Parser Lokal.`,
      };
    }
  }

  const fallback = generateCPViaLocalFallback(
    params.extractedText,
    params.fileName
  );

  return {
    engine: "local-fallback",
    problem: fallback.problem,
    sourceFileName: params.fileName,
    note: fallback.extractedSolutionFromFile
      ? "Mode Parser Lokal aktif — bagian soal & kode C berhasil diekstrak dari berkas. Isi GEMINI_API_KEY di .env untuk penambahan hidden test cases otomatis."
      : "Mode Parser Lokal aktif — deskripsi, format input/output, dan sample diekstrak dari berkas. Isi GEMINI_API_KEY di .env agar kunci jawaban bahasa C penuh dan hidden test cases ter-generate otomatis oleh Gemini AI.",
  };
}
