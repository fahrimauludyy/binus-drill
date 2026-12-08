import { NextRequest, NextResponse } from "next/server";
import { deleteQuestion } from "@/lib/store";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json({ error: "ID soal tidak valid." }, { status: 400 });
    }

    const deleted = await deleteQuestion(id);
    if (!deleted) {
      return NextResponse.json({ error: "Soal tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ success: true, id });
  } catch (err) {
    console.error("DELETE /api/questions/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus soal." },
      { status: 500 }
    );
  }
}
