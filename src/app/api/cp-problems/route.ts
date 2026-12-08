import { NextRequest, NextResponse } from "next/server";
import { createCPProblem, listCPProblems } from "@/lib/store";
import { cpProblemCreateSchema } from "@/lib/validators";

export async function GET() {
  try {
    const result = await listCPProblems();
    return NextResponse.json({
      problems: result.data,
      total: result.data.length,
      storage: result.storage,
    });
  } catch (err) {
    console.error("GET /api/cp-problems error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil daftar soal CP." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = cpProblemCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data soal CP tidak valid.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const created = await createCPProblem(parsed.data);
    return NextResponse.json({ problem: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/cp-problems error:", err);
    return NextResponse.json(
      { error: "Gagal menambahkan soal CP baru." },
      { status: 500 }
    );
  }
}
