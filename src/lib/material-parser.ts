import JSZip from "jszip";
import { extractText } from "unpdf";
import {
  SUPPORTED_MATERIAL_EXTENSIONS,
  type SupportedMaterialExt,
} from "./constants";

export const MAX_MATERIAL_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

export interface ParsedMaterialResult {
  fileType: SupportedMaterialExt;
  slideCount: number;
  extractedText: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) =>
      String.fromCodePoint(Number.parseInt(dec, 10))
    );
}

function extractXmlParagraphs(
  xml: string,
  paragraphTag: string,
  textTag: string
): string {
  const pRegex = new RegExp(`<${paragraphTag}\\b[^>]*>([\\s\\S]*?)<\\/${paragraphTag}>`, "g");
  const tRegex = new RegExp(`<${textTag}\\b[^>]*>([\\s\\S]*?)<\\/${textTag}>`, "g");
  const lines: string[] = [];

  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pBody = pMatch[1];
    const parts: string[] = [];
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(pBody)) !== null) {
      parts.push(decodeXmlEntities(tMatch[1]));
    }
    const line = parts.join("").replace(/\s+/g, " ").trim();
    if (line) {
      lines.push(line);
    }
  }

  return lines.join("\n");
}

async function parsePptxBuffer(buffer: Buffer): Promise<ParsedMaterialResult> {
  const zip = await JSZip.loadAsync(buffer);
  const slideEntries: Array<{ num: number; path: string }> = [];

  zip.forEach((relativePath) => {
    const match = /^ppt\/slides\/slide(\d+)\.xml$/i.exec(relativePath);
    if (match) {
      slideEntries.push({
        num: Number.parseInt(match[1], 10),
        path: relativePath,
      });
    }
  });

  if (slideEntries.length === 0) {
    throw new Error(
      "File PPTX tidak memiliki slide yang dapat dibaca. Pastikan berkas tidak terenkripsi atau rusak."
    );
  }

  slideEntries.sort((a, b) => a.num - b.num);

  const sections: string[] = [];
  for (const slide of slideEntries) {
    const file = zip.file(slide.path);
    if (!file) continue;
    const xml = await file.async("string");
    let text = extractXmlParagraphs(xml, "a:p", "a:t");

    // Baca juga speaker notes bila tersedia
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${slide.num}.xml`);
    if (notesFile) {
      const notesXml = await notesFile.async("string");
      const notesText = extractXmlParagraphs(notesXml, "a:p", "a:t")
        .replace(/^\d+$/gm, "")
        .trim();
      if (notesText) {
        text = text ? `${text}\n[Catatan Slide]: ${notesText}` : notesText;
      }
    }

    if (text.trim()) {
      sections.push(`--- Slide ${slide.num} ---\n${text.trim()}`);
    }
  }

  const extractedText = sections.join("\n\n").trim();
  if (!extractedText) {
    throw new Error(
      "Tidak ada teks yang ditemukan di dalam PPTX (kemungkinan seluruh isi berupa gambar)."
    );
  }

  return {
    fileType: "pptx",
    slideCount: slideEntries.length,
    extractedText,
  };
}

async function parseDocxBuffer(buffer: Buffer): Promise<ParsedMaterialResult> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error(
      "File DOCX tidak valid atau word/document.xml tidak ditemukan."
    );
  }

  const xml = await docFile.async("string");
  const extractedText = extractXmlParagraphs(xml, "w:p", "w:t").trim();
  if (!extractedText) {
    throw new Error("Tidak ada teks yang berhasil diekstrak dari berkas DOCX.");
  }

  const approxPages = Math.max(1, Math.ceil(extractedText.length / 2200));
  return {
    fileType: "docx",
    slideCount: approxPages,
    extractedText,
  };
}

async function parsePdfBuffer(buffer: Buffer): Promise<ParsedMaterialResult> {
  const result = await extractText(new Uint8Array(buffer), {
    mergePages: false,
  });

  const pages = Array.isArray(result.text)
    ? result.text
    : [String(result.text ?? "")];
  const sections = pages
    .map((pageText, idx) => {
      const cleaned = pageText
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+/g, " ")
        .trim();
      return cleaned ? `--- Halaman ${idx + 1} ---\n${cleaned}` : "";
    })
    .filter(Boolean);

  const extractedText = sections.join("\n\n").trim();
  if (!extractedText) {
    throw new Error(
      "PDF tidak mengandung teks yang bisa dibaca (kemungkinan hasil scan gambar tanpa OCR)."
    );
  }

  return {
    fileType: "pdf",
    slideCount: result.totalPages || pages.length || 1,
    extractedText,
  };
}

function parsePlainTextBuffer(
  buffer: Buffer,
  ext: "txt" | "md"
): ParsedMaterialResult {
  const extractedText = buffer.toString("utf8").replace(/\r\n/g, "\n").trim();
  if (!extractedText) {
    throw new Error("Berkas teks kosong.");
  }
  const sections = Math.max(1, extractedText.split(/\n{2,}/).length);
  return {
    fileType: ext,
    slideCount: sections,
    extractedText,
  };
}

export function detectExtension(fileName: string): SupportedMaterialExt | null {
  const lower = fileName.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx < 0) return null;
  const ext = lower.slice(dotIdx + 1);
  if (
    (SUPPORTED_MATERIAL_EXTENSIONS as readonly string[]).includes(ext)
  ) {
    return ext as SupportedMaterialExt;
  }
  return null;
}

export async function parseStudyMaterialFile(
  buffer: Buffer,
  fileName: string
): Promise<ParsedMaterialResult> {
  if (buffer.length === 0) {
    throw new Error("Berkas yang diunggah kosong.");
  }
  if (buffer.length > MAX_MATERIAL_FILE_SIZE) {
    throw new Error("Ukuran berkas melebihi batas maksimal 15 MB.");
  }

  const ext = detectExtension(fileName);
  if (!ext) {
    throw new Error(
      "Format berkas tidak didukung. Gunakan .pptx, .pdf, .docx, .txt, atau .md."
    );
  }

  switch (ext) {
    case "pptx":
      return parsePptxBuffer(buffer);
    case "docx":
      return parseDocxBuffer(buffer);
    case "pdf":
      return parsePdfBuffer(buffer);
    case "txt":
    case "md":
      return parsePlainTextBuffer(buffer, ext);
  }
}
