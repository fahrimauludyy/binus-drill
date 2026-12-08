import { NextRequest, NextResponse } from "next/server";
import { importQuestions } from "@/lib/store";
import { questionImportSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = Array.isArray(body) ? body : body?.questions;

    const parsed = questionImportSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Format JSON soal tidak valid.",
          issues: parsed.error.issues.slice(0, 10).map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const result = await importQuestions(parsed.data);
    return NextResponse.json(
      {
        importedCount: result.importedCount,
        questions: result.items,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/questions/import error:", err);
    return NextResponse.json(
      { error: "Gagal memproses impor JSON. Pastikan format JSON valid." },
      { status: 400 }
    );
  }
}
