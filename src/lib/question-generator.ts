import {
  inferQuestionDifficulty,
  type CourseName,
  type ExamType,
} from "./constants";
import type {
  GeneratedQuestionDraft,
  GenerateQuestionsResponse,
  StudyMaterialDTO,
} from "./types";
import { questionImportSchema } from "./validators";

interface GenerateParams {
  materials: StudyMaterialDTO[];
  course: CourseName;
  type: ExamType;
  count: number;
  instruction?: string;
}

function buildContextPrompt(params: GenerateParams): string {
  const lectureMaterials = params.materials.filter(
    (m) => m.category === "Materi Kuliah"
  );
  const referenceExams = params.materials.filter(
    (m) => m.category === "Referensi Soal BINUS"
  );

  // Jaga ukuran konteks agar tetap hemat token & cepat (maks ~36.000 karakter)
  const MAX_TOTAL_CHARS = 36000;
  const perDocBudget = Math.max(
    3000,
    Math.floor(MAX_TOTAL_CHARS / Math.max(1, params.materials.length))
  );

  const formatDocs = (docs: StudyMaterialDTO[]) =>
    docs
      .map((doc) => {
        const snippet = doc.extractedText.slice(0, perDocBudget);
        return `### [${doc.category}] ${doc.title} (${doc.fileName})\n${snippet}`;
      })
      .join("\n\n");

  const sections: string[] = [];
  if (lectureMaterials.length > 0) {
    sections.push(
      `=== MATERI KULIAH (SUMBER KONSEP UTAMA) ===\n${formatDocs(lectureMaterials)}`
    );
  }
  if (referenceExams.length > 0) {
    sections.push(
      `=== REFERENSI SOAL BINUS (ACUAN GAYA, FORMAT, DAN TINGKAT KESULITAN) ===\n${formatDocs(referenceExams)}`
    );
  }

  return `Kamu adalah dosen & penyusun soal ujian Computer Science BINUS University.
Tugasmu adalah membuat tepat ${params.count} soal latihan pilihan ganda berkualitas tinggi dalam Bahasa Indonesia berdasarkan berkas materi kuliah dan/atau referensi soal BINUS yang diberikan di bawah.

ATURAN WAJIB:
1. Mata kuliah: "${params.course}"
2. Tipe evaluasi: "${params.type}"
3. Jika terdapat berkas "Referensi Soal BINUS", tiru gaya penulisan, kedalaman analisis, serta format soalnya, tetapi tetap variasikan angka/kasus atau ambil konsep dari "Materi Kuliah" agar menjadi latihan yang segar dan akurat.
4. Jika soal membutuhkan potongan kode (C, pseudocode, matriks, atau tabel), letakkan pada field "code" (string); jika tidak perlu kode, isi "code" dengan null.
5. Setiap soal HARUS memiliki tepat 4 pilihan jawaban (options) yang masuk akal, tidak ambigu, dan tidak mengandung prefiks huruf "A." / "B." di dalam teks opsi.
6. Field "answer" adalah indeks bilangan bulat 0..3 (0=A, 1=B, 2=C, 3=D) yang 100% terverifikasi benar secara matematis/teknis.
7. Field "explanation" menjelaskan alasan langkah demi langkah dengan jelas dan menyebut bagian materi/slide terkait bila memungkinkan.
8. Kembalikan HANYA JSON array valid tanpa markdown fence, sesuai struktur:
[
  {
    "course": "${params.course}",
    "type": "${params.type}",
    "question": "...",
    "code": null,
    "options": ["opsi A", "opsi B", "opsi C", "opsi D"],
    "answer": 0,
    "explanation": "..."
  }
]
${params.instruction ? `\nINSTRUKSI TAMBAHAN PENGGUNA:\n${params.instruction}\n` : ""}
${sections.join("\n\n")}`;
}

async function generateViaGemini(
  params: GenerateParams
): Promise<GeneratedQuestionDraft[]> {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = buildContextPrompt(params);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Gemini API HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  if (!rawText) {
    throw new Error("Respons Gemini API kosong.");
  }

  // Bersihkan kemungkinan markdown fence bila ada
  const jsonText = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const parsedJson = JSON.parse(jsonText);
  const items = Array.isArray(parsedJson)
    ? parsedJson
    : Array.isArray(parsedJson?.questions)
    ? parsedJson.questions
    : [];

  // Paksa course & type agar selalu konsisten dengan pilihan pengguna
  const normalized = items.slice(0, params.count).map((item: Record<string, unknown>) => ({
    course: params.course,
    type: params.type,
    difficulty:
      item.difficulty === "Easy" ||
      item.difficulty === "Medium" ||
      item.difficulty === "Hard"
        ? item.difficulty
        : inferQuestionDifficulty(params.type),
    question: String(item.question ?? "").trim(),
    code:
      typeof item.code === "string" && item.code.trim().length > 0
        ? item.code
        : null,
    options: Array.isArray(item.options)
      ? item.options.slice(0, 4).map((o) => String(o).trim())
      : [],
    answer:
      typeof item.answer === "number" && item.answer >= 0 && item.answer <= 3
        ? Math.floor(item.answer)
        : 0,
    explanation: String(item.explanation ?? "").trim(),
  }));

  const validated = questionImportSchema.safeParse(normalized);
  if (!validated.success) {
    throw new Error(
      `Format keluaran Gemini tidak lolos validasi: ${validated.error.issues[0]?.message ?? "invalid"}`
    );
  }

  return validated.data.map((q) => ({
    course: q.course,
    type: q.type,
    difficulty: q.difficulty,
    question: q.question,
    code: q.code,
    options: [q.options[0], q.options[1], q.options[2], q.options[3]],
    answer: q.answer,
    explanation: q.explanation,
  }));
}

/**
 * Stage 1 Local Extractor: Mendeteksi soal pilihan ganda yang sudah tertulis
 * di dalam berkas Referensi Soal BINUS (format: 1. ... A. ... B. ... C. ... D. ...)
 */
function parseExistingMCQsFromText(
  materials: StudyMaterialDTO[],
  course: CourseName,
  type: ExamType
): GeneratedQuestionDraft[] {
  const results: GeneratedQuestionDraft[] = [];
  const mcqRegex =
    /(?:^|\n)\s*(?:Soal\s*)?(\d{1,3})[.)]\s+([\s\S]*?)\n\s*A[.)]\s+([^\n]+)\n\s*B[.)]\s+([^\n]+)\n\s*C[.)]\s+([^\n]+)\n\s*D[.)]\s+([^\n]+)(?:\n\s*(?:Jawaban|Kunci|Answer)\s*[:=-]\s*([A-Da-d]))?/gi;

  for (const mat of materials) {
    let match: RegExpExecArray | null;
    while ((match = mcqRegex.exec(mat.extractedText)) !== null) {
      const qText = match[2].replace(/\s+/g, " ").trim();
      const opts: [string, string, string, string] = [
        match[3].trim(),
        match[4].trim(),
        match[5].trim(),
        match[6].trim(),
      ];
      if (qText.length < 10 || opts.some((o) => o.length === 0)) continue;

      const keyLetter = match[7]?.toUpperCase();
      const answerIdx = keyLetter ? Math.max(0, "ABCD".indexOf(keyLetter)) : 0;

      results.push({
        course,
        type,
        question: qText,
        code: null,
        options: opts,
        answer: answerIdx,
        explanation: keyLetter
          ? `Diekstrak langsung dari berkas referensi "${mat.title}" (kunci tercatat: ${keyLetter}). Silakan periksa kembali atau tambahkan rincian pembahasan sebelum disimpan.`
          : `Diekstrak langsung dari berkas referensi "${mat.title}". Kunci jawaban default diset ke A — silakan sesuaikan kunci & pembahasan pada pratinjau.`,
      });
    }
  }

  return results;
}

interface SlideConcept {
  sourceTitle: string;
  slideLabel: string;
  heading: string;
  summary: string;
  codeSnippet: string | null;
}

function extractConceptsFromMaterials(
  materials: StudyMaterialDTO[]
): SlideConcept[] {
  const concepts: SlideConcept[] = [];

  for (const mat of materials) {
    const rawSections = mat.extractedText.split(
      /(?=^--- (?:Slide|Halaman) \d+ ---$)/gm
    );

    for (let sIdx = 0; sIdx < rawSections.length; sIdx++) {
      const block = rawSections[sIdx].trim();
      if (!block) continue;

      const lines = block
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      let slideLabel = `Bagian ${sIdx + 1}`;
      let startIdx = 0;
      if (/^--- (?:Slide|Halaman) \d+ ---$/.test(lines[0])) {
        slideLabel = lines[0].replace(/^---\s*|\s*---$/g, "");
        startIdx = 1;
      }

      const contentLines = lines.slice(startIdx).filter((l) => l.length >= 4);
      if (contentLines.length < 2) continue;

      const heading = contentLines[0]
        .replace(/^[\d.\-•*]+\s*/, "")
        .slice(0, 95)
        .trim();

      const codeLines = contentLines.filter((l) =>
        /(#include|int\s+main|printf\s*\(|scanf\s*\(|for\s*\(|while\s*\(|return\s+\d|SET\s+|DOWHILE\s+)/.test(
          l
        )
      );
      const textLines = contentLines
        .slice(1)
        .filter((l) => !codeLines.includes(l) && !/^\[Catatan Slide\]/.test(l));

      const summary = textLines
        .slice(0, 3)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

      if (heading.length >= 4 && summary.length >= 20) {
        concepts.push({
          sourceTitle: mat.title,
          slideLabel,
          heading,
          summary: summary.slice(0, 170),
          codeSnippet: codeLines.length >= 2 ? codeLines.slice(0, 10).join("\n") : null,
        });
      }
    }
  }

  return concepts;
}

function generateViaLocalFallback(params: GenerateParams): {
  questions: GeneratedQuestionDraft[];
  extractedFromRefCount: number;
} {
  const extracted = parseExistingMCQsFromText(
    params.materials,
    params.course,
    params.type
  );

  const drafts: GeneratedQuestionDraft[] = extracted.slice(0, params.count);
  const extractedFromRefCount = drafts.length;

  if (drafts.length < params.count) {
    const concepts = extractConceptsFromMaterials(params.materials);
    const needed = params.count - drafts.length;

    const fallbackDistractors = [
      "Proses yang hanya berlaku pada kompilasi perangkat keras tanpa melibatkan logika program.",
      "Metode penyimpanan permanen yang tidak memengaruhi struktur data maupun hasil evaluasi.",
      "Pendekatan yang meniadakan seluruh syarat batas dan asumsi dasar pada mata kuliah ini.",
      "Konsep yang tidak berkaitan dengan topik yang dibahas pada slide materi tersebut.",
    ];

    for (let i = 0; i < concepts.length && drafts.length < params.count && i < needed; i++) {
      const target = concepts[i];
      const otherSummaries = concepts
        .filter((_, idx) => idx !== i)
        .map((c) => c.summary)
        .filter((s) => s !== target.summary);

      const distractors: string[] = [];
      for (const s of otherSummaries) {
        if (distractors.length < 3) distractors.push(s);
      }
      let fbIdx = 0;
      while (distractors.length < 3) {
        distractors.push(fallbackDistractors[fbIdx % fallbackDistractors.length]);
        fbIdx++;
      }

      // Letakkan jawaban benar pada posisi deterministik namun bervariasi (0..3)
      const correctPos = i % 4;
      const options: string[] = [];
      let dPtr = 0;
      for (let pos = 0; pos < 4; pos++) {
        if (pos === correctPos) {
          options.push(target.summary);
        } else {
          options.push(distractors[dPtr++]);
        }
      }

      drafts.push({
        course: params.course,
        type: params.type,
        question: `Berdasarkan materi "${target.sourceTitle}" (${target.slideLabel}), pernyataan manakah yang paling tepat menjelaskan topik "${target.heading}"?`,
        code: target.codeSnippet,
        options: [options[0], options[1], options[2], options[3]],
        answer: correctPos,
        explanation: `Sesuai ringkasan pada ${target.slideLabel} dari "${target.sourceTitle}": ${target.summary}`,
      });
    }
  }

  // Jika teks sangat singkat dan belum ada 1 konsep pun yang memenuhi syarat
  if (drafts.length === 0 && params.materials.length > 0) {
    const mat = params.materials[0];
    const snippet = mat.extractedText.replace(/\s+/g, " ").trim().slice(0, 160);
    drafts.push({
      course: params.course,
      type: params.type,
      question: `Manakah ringkasan yang paling sesuai dengan isi berkas "${mat.title}" untuk mata kuliah ${params.course}?`,
      code: null,
      options: [
        snippet || "Isi materi utama dari berkas yang diunggah.",
        "Konfigurasi jaringan perangkat keras tingkat lanjut yang tidak dibahas di berkas ini.",
        "Prosedur administrasi non-akademik di luar kurikulum Computer Science.",
        "Algoritma grafika 3D yang tidak tercantum pada dokumen referensi.",
      ],
      answer: 0,
      explanation: `Draf otomatis dibuat dari kutipan berkas "${mat.title}". Silakan sunting pertanyaan dan pilihan jawaban sebelum disimpan ke Bank Soal.`,
    });
  }

  return { questions: drafts, extractedFromRefCount };
}

export async function generateQuestionsFromMaterials(
  params: GenerateParams
): Promise<GenerateQuestionsResponse> {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (apiKey) {
    try {
      const questions = await generateViaGemini(params);
      return {
        engine: "gemini",
        questions,
      };
    } catch (err) {
      const fallback = generateViaLocalFallback(params);
      return {
        engine: "local-fallback",
        questions: fallback.questions,
        note: `Gemini API gagal dihubungi (${err instanceof Error ? err.message : "error"}), otomatis beralih ke Ekstraktor Lokal.`,
      };
    }
  }

  const fallback = generateViaLocalFallback(params);
  return {
    engine: "local-fallback",
    questions: fallback.questions,
    note:
      fallback.extractedFromRefCount > 0
        ? `Mode Ekstraktor Lokal aktif (${fallback.extractedFromRefCount} soal terdeteksi dari berkas referensi). Isi GEMINI_API_KEY di .env untuk generasi soal AI yang lebih mendalam.`
        : "Mode Ekstraktor Lokal aktif — draf disusun langsung dari struktur slide/teks berkas. Isi GEMINI_API_KEY di .env untuk generasi soal cerdas menggunakan Gemini AI.",
  };
}
