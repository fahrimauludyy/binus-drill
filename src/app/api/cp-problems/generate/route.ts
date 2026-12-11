import { NextRequest, NextResponse } from "next/server";
import { generateCPProblemFromFileText } from "@/lib/cp-generator";
import { parseStudyMaterialFile } from "@/lib/material-parser";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const instruction = String(formData.get("instruction") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          error:
            "Unggah berkas contoh soal CP terlebih dahulu (.pdf, .docx, .pptx, .txt, atau .md).",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let parsed;
    try {
      parsed = await parseStudyMaterialFile(buffer, file.name);
    } catch (parseErr) {
      return NextResponse.json(
        {
          error:
            parseErr instanceof Error
              ? parseErr.message
              : "Gagal mengekstrak teks dari berkas soal CP.",
        },
        { status: 400 }
      );
    }

    const generated = await generateCPProblemFromFileText({
      extractedText: parsed.extractedText,
      fileName: file.name,
      instruction: instruction || undefined,
    });

    return NextResponse.json(generated);
  } catch (err) {
    console.error("POST /api/cp-problems/generate error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat men-generate soal CP dari berkas." },
      { status: 500 }
    );
  }
}
