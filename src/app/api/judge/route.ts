import { NextRequest, NextResponse } from "next/server";
import { judgeProblemSubmission, runCustomInput } from "@/lib/judge-engine";
import { getCPProblemById, recordCPSubmission } from "@/lib/store";
import { judgeRequestSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = judgeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Permintaan judge tidak valid.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const { code, stdin, problemId, sessionKey } = parsed.data;

    // Mode Run Sample / Custom Input (ketika `stdin` disertakan secara eksplisit)
    if (typeof stdin === "string") {
      const problem = problemId ? await getCPProblemById(problemId) : null;
      const runResult = await runCustomInput(code, stdin, problem);
      return NextResponse.json(runResult);
    }

    // Mode Submit & Judge terhadap seluruh test case soal
    if (!problemId) {
      return NextResponse.json(
        { error: "Sertakan stdin (untuk Run) atau problemId (untuk Submit & Judge)." },
        { status: 400 }
      );
    }

    const problem = await getCPProblemById(problemId);
    if (!problem) {
      return NextResponse.json(
        { error: "Soal CP tidak ditemukan." },
        { status: 404 }
      );
    }

    const judgeResult = await judgeProblemSubmission(code, problem);

    if (sessionKey && sessionKey.trim().length >= 3) {
      await recordCPSubmission({
        sessionKey: sessionKey.trim(),
        problemId: problem.id,
        code,
        verdict: judgeResult.verdict,
        passedCount: judgeResult.passedCount ?? 0,
        totalCount: judgeResult.totalCount ?? problem.testCases.length,
      }).catch((e) => console.error("Record submission error:", e));
    }

    return NextResponse.json(judgeResult);
  } catch (err) {
    console.error("POST /api/judge error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengeksekusi kode C." },
      { status: 500 }
    );
  }
}
