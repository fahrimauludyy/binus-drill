import { NextRequest, NextResponse } from "next/server";
import { generateQuestionsFromMaterials } from "@/lib/question-generator";
import { getMaterialsByIds } from "@/lib/store";
import { generateFromMaterialsSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = generateFromMaterialsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Pengaturan pembuatan soal tidak valid.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const materials = await getMaterialsByIds(parsed.data.materialIds);
    if (materials.length === 0) {
      return NextResponse.json(
        { error: "Berkas materi yang dipilih tidak ditemukan." },
        { status: 404 }
      );
    }

    const result = await generateQuestionsFromMaterials({
      materials,
      course: parsed.data.course,
      type: parsed.data.type,
      count: parsed.data.count,
      instruction: parsed.data.instruction,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/materials/generate error:", err);
    return NextResponse.json(
      { error: "Gagal membuat draf soal dari berkas yang dipilih." },
      { status: 500 }
    );
  }
}
