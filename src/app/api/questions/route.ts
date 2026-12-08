import { NextRequest, NextResponse } from "next/server";
import { createQuestion, listQuestions } from "@/lib/store";
import { questionCreateSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const course = searchParams.get("course") ?? undefined;
  const type = searchParams.get("type") ?? undefined;
  const search = searchParams.get("search") ?? undefined;

  try {
    const result = await listQuestions({ course, type, search });
    return NextResponse.json({
      questions: result.data,
      total: result.data.length,
      storage: result.storage,
    });
  } catch (err) {
    console.error("GET /api/questions error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil daftar bank soal." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = questionCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data soal tidak valid.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const created = await createQuestion(parsed.data);
    return NextResponse.json({ question: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/questions error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan soal baru." },
      { status: 500 }
    );
  }
}
