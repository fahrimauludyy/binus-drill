import { NextRequest, NextResponse } from "next/server";
import { parseStudyMaterialFile } from "@/lib/material-parser";
import { createMaterial, listMaterials } from "@/lib/store";
import { materialMetadataSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const course = searchParams.get("course") ?? undefined;
  const category = searchParams.get("category") ?? undefined;

  try {
    const result = await listMaterials({ course, category });
    return NextResponse.json({
      materials: result.data,
      total: result.data.length,
      storage: result.storage,
    });
  } catch (err) {
    console.error("GET /api/materials error:", err);
    return NextResponse.json(
      { error: "Gagal mengambil daftar berkas materi & referensi." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const courseRaw = String(formData.get("course") ?? "");
    const categoryRaw = String(formData.get("category") ?? "");
    const titleRaw = String(formData.get("title") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Berkas wajib diunggah (PPTX, PDF, DOCX, TXT, atau MD)." },
        { status: 400 }
      );
    }

    const fallbackTitle = file.name.replace(/\.[^.]+$/, "").trim() || file.name;
    const parsedMeta = materialMetadataSchema.safeParse({
      title: titleRaw || fallbackTitle,
      course: courseRaw,
      category: categoryRaw,
    });

    if (!parsedMeta.success) {
      return NextResponse.json(
        {
          error: "Metadata berkas tidak valid.",
          issues: parsedMeta.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extracted;
    try {
      extracted = await parseStudyMaterialFile(buffer, file.name);
    } catch (parseErr) {
      return NextResponse.json(
        {
          error:
            parseErr instanceof Error
              ? parseErr.message
              : "Gagal membaca isi berkas.",
        },
        { status: 400 }
      );
    }

    const created = await createMaterial({
      title: parsedMeta.data.title,
      course: parsedMeta.data.course,
      category: parsedMeta.data.category,
      fileName: file.name,
      fileType: extracted.fileType,
      fileSize: buffer.length,
      slideCount: extracted.slideCount,
      extractedText: extracted.extractedText,
    });

    return NextResponse.json({ material: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/materials error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses unggahan berkas." },
      { status: 500 }
    );
  }
}
