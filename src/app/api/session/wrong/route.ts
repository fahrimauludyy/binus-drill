import { NextRequest, NextResponse } from "next/server";
import { listWrongQuestionIds, syncWrongQuestions } from "@/lib/store";
import { wrongQuestionToggleSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const sessionKey = request.nextUrl.searchParams.get("sessionKey")?.trim();
  if (!sessionKey) {
    return NextResponse.json({ questionIds: [] });
  }

  try {
    const questionIds = await listWrongQuestionIds(sessionKey);
    return NextResponse.json({ questionIds });
  } catch (err) {
    console.error("GET /api/session/wrong error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil daftar soal perlu diulang." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = wrongQuestionToggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload sinkronisasi soal salah tidak valid." },
        { status: 400 }
      );
    }

    const questionIds = await syncWrongQuestions(
      parsed.data.sessionKey,
      parsed.data.questionIds,
      parsed.data.resolvedIds
    );
    return NextResponse.json({ questionIds });
  } catch (err) {
    console.error("POST /api/session/wrong error:", err);
    return NextResponse.json(
      { error: "Gagal menyinkronkan daftar soal salah." },
      { status: 500 }
    );
  }
}
