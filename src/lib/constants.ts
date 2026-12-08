export const COURSES = [
  "Algorithm & Programming",
  "Program Design Method",
  "Matematika Diskrit",
  "Basic Statistics",
  "Linear Algebra",
] as const;

export type CourseName = (typeof COURSES)[number];

export const EXAM_TYPES = ["Quiz", "UTS", "UAS"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];

export const CP_DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type CPDifficulty = (typeof CP_DIFFICULTIES)[number];

export const QUESTION_DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  Easy: "Easy (Mudah)",
  Medium: "Medium (Sedang)",
  Hard: "Hard (Sulit)",
};

export function inferQuestionDifficulty(type: string): QuestionDifficulty {
  if (type === "Quiz") return "Easy";
  if (type === "UAS") return "Hard";
  return "Medium";
}

export const MATERIAL_CATEGORIES = [
  "Materi Kuliah",
  "Referensi Soal BINUS",
] as const;
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export const SUPPORTED_MATERIAL_EXTENSIONS = [
  "pptx",
  "pdf",
  "docx",
  "txt",
  "md",
] as const;
export type SupportedMaterialExt =
  (typeof SUPPORTED_MATERIAL_EXTENSIONS)[number];

export const OPTION_LABELS = ["A", "B", "C", "D"] as const;

export const COURSE_METADATA: Record<
  CourseName,
  { short: string; description: string; code: string }
> = {
  "Algorithm & Programming": {
    short: "Algopro",
    description: "Pointer, rekursi, array, string, struct, dan sorting dalam bahasa C.",
    code: "COMP6047",
  },
  "Program Design Method": {
    short: "PDM",
    description: "Pseudocode, flowchart, modularisasi, coupling, dan perancangan terstruktur.",
    code: "COMP6048",
  },
  "Matematika Diskrit": {
    short: "Matdis",
    description: "Logika proposisional, himpunan, kombinatorika, relasi, dan teori graf.",
    code: "MATH6025",
  },
  "Basic Statistics": {
    short: "Statistika",
    description: "Probabilitas, distribusi normal & binomial, uji hipotesis, dan regresi.",
    code: "STAT6171",
  },
  "Linear Algebra": {
    short: "Aljabar Linear",
    description: "SPL, determinan, vektor eigen, ruang vektor, dan transformasi linear.",
    code: "MATH6030",
  },
};
