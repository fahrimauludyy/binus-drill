import { z } from "zod";
import {
  COURSES,
  CP_DIFFICULTIES,
  EXAM_TYPES,
  MATERIAL_CATEGORIES,
  QUESTION_DIFFICULTIES,
} from "./constants";

export const questionCreateSchema = z.object({
  course: z.enum(COURSES, {
    message: "Mata kuliah harus salah satu dari 5 mata kuliah resmi BINUS.",
  }),
  type: z.enum(EXAM_TYPES, {
    message: "Tipe evaluasi harus Quiz, UTS, atau UAS.",
  }),
  difficulty: z.enum(QUESTION_DIFFICULTIES).optional().default("Medium"),
  question: z
    .string()
    .trim()
    .min(8, "Teks pertanyaan minimal 8 karakter."),
  code: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val && val.trim().length > 0 ? val : null)),
  options: z
    .array(z.string().trim().min(1, "Setiap opsi jawaban wajib diisi."))
    .length(4, "Harus terdiri dari tepat 4 pilihan jawaban (A–D)."),
  answer: z
    .number()
    .int()
    .min(0, "Indeks jawaban minimal 0 (A).")
    .max(3, "Indeks jawaban maksimal 3 (D)."),
  explanation: z
    .string()
    .trim()
    .min(5, "Pembahasan minimal 5 karakter."),
});

export const questionImportSchema = z
  .array(questionCreateSchema)
  .min(1, "Array JSON harus berisi minimal 1 soal.")
  .max(200, "Maksimal 200 soal per impor.");

export const cpTestCaseSchema = z.object({
  input: z.string(),
  expectedOutput: z.string(),
  isSample: z.boolean().optional().default(false),
});

export const cpProblemCreateSchema = z.object({
  title: z.string().trim().min(3, "Judul soal minimal 3 karakter."),
  difficulty: z.enum(CP_DIFFICULTIES),
  topic: z.string().trim().min(2, "Topik minimal 2 karakter."),
  desc: z.string().trim().min(10, "Deskripsi soal minimal 10 karakter."),
  inputFmt: z.string().trim().min(3, "Format input wajib diisi."),
  outputFmt: z.string().trim().min(3, "Format output wajib diisi."),
  testCases: z
    .array(cpTestCaseSchema)
    .min(1, "Minimal harus memiliki 1 test case."),
  starter: z.string().min(5, "Starter template bahasa C wajib diisi."),
  solution: z.string().min(5, "Kunci jawaban bahasa C wajib diisi."),
  hint: z.string().trim().min(3, "Hint algoritma wajib diisi."),
});

export const judgeRequestSchema = z.object({
  code: z.string().trim().min(1, "Kode program C tidak boleh kosong."),
  stdin: z.string().optional(),
  problemId: z.string().optional(),
  sessionKey: z.string().optional(),
});

export const wrongQuestionToggleSchema = z.object({
  sessionKey: z.string().trim().min(3),
  questionIds: z.array(z.string().min(1)).default([]),
  resolvedIds: z.array(z.string().min(1)).default([]),
});

export const materialMetadataSchema = z.object({
  title: z.string().trim().min(2, "Judul materi minimal 2 karakter.").max(160),
  course: z.enum(COURSES, {
    message: "Mata kuliah harus salah satu dari 5 mata kuliah resmi BINUS.",
  }),
  category: z.enum(MATERIAL_CATEGORIES, {
    message: "Kategori harus Materi Kuliah atau Referensi Soal BINUS.",
  }),
});

export const generateFromMaterialsSchema = z.object({
  materialIds: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 berkas materi atau referensi soal.")
    .max(10, "Maksimal 10 berkas sekaligus."),
  course: z.enum(COURSES, {
    message: "Mata kuliah tujuan tidak valid.",
  }),
  type: z.enum(EXAM_TYPES, {
    message: "Tipe evaluasi harus Quiz, UTS, atau UAS.",
  }),
  count: z
    .number()
    .int()
    .min(1, "Minimal buat 1 soal.")
    .max(15, "Maksimal 15 soal per sekali generate."),
  instruction: z
    .string()
    .trim()
    .max(500, "Instruksi tambahan maksimal 500 karakter.")
    .optional(),
});
