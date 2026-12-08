import { NextRequest, NextResponse } from "next/server";
import { deleteMaterial } from "@/lib/store";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json(
        { error: "ID berkas tidak valid." },
        { status: 400 }
      );
    }

    const deleted = await deleteMaterial(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Berkas materi tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, id });
  } catch (err) {
    console.error("DELETE /api/materials/[id] error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus berkas materi." },
      { status: 500 }
    );
  }
}
