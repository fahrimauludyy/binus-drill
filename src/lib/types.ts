import type {
  CPDifficulty,
  CourseName,
  ExamType,
  QuestionDifficulty,
} from "./constants";

export interface QuestionDTO {
  id: string;
  course: CourseName | string;
  type: ExamType | string;
  difficulty: QuestionDifficulty | string;
  question: string;
  code?: string | null;
  options: string[];
  answer: number;
  explanation: string;
  createdAt: string;
}

export interface CPTestCase {
  input: string;
  expectedOutput: string;
  isSample?: boolean;
}

export interface CPProblemDTO {
  id: string;
  title: string;
  difficulty: CPDifficulty | string;
  topic: string;
  desc: string;
  inputFmt: string;
  outputFmt: string;
  testCases: CPTestCase[];
  starter: string;
  solution: string;
  hint: string;
  createdAt: string;
}

export interface CPSubmissionDTO {
  id: string;
  sessionKey: string;
  problemId: string;
  code: string;
  verdict: JudgeVerdict;
  passedCount: number;
  totalCount: number;
  createdAt: string;
}

export type PracticeMode = "relaxed" | "exam" | "wrong_review";

export type JudgeVerdict =
  | "Accepted (AC)"
  | "Wrong Answer (WA)"
  | "Time Limit Exceeded"
  | "Compile Error"
  | "Runtime Error";

export interface JudgeTestCaseResult {
  index: number;
  isSample: boolean;
  passed: boolean;
  verdict: JudgeVerdict;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  stderr?: string;
  timeMs?: number;
}

export interface JudgeResponse {
  mode: "run" | "submit";
  engine: "judge0" | "local-gcc" | "dev-fallback";
  verdict: JudgeVerdict;
  stdout?: string;
  stderr?: string;
  compileOutput?: string;
  timeMs?: number;
  passedCount?: number;
  totalCount?: number;
  results?: JudgeTestCaseResult[];
  note?: string;
}

export interface PracticeSessionConfig {
  course: string; // "ALL" or CourseName
  type: string; // "ALL" or ExamType
  difficulty: string; // "ALL" or QuestionDifficulty
  mode: PracticeMode;
  count: number | "ALL";
  questionsPerMinute: number;
  shuffle: boolean;
  label?: string;
}

export interface LastScoreSummary {
  scorePercent: number;
  correct: number;
  total: number;
  label: string;
  mode: PracticeMode;
  durationSeconds: number;
  completedAt: string;
}

export interface PracticeHistoryEntry extends LastScoreSummary {
  id: string;
}

export interface StudyMaterialDTO {
  id: string;
  title: string;
  course: CourseName | string;
  category: "Materi Kuliah" | "Referensi Soal BINUS" | string;
  fileName: string;
  fileType: string;
  fileSize: number;
  slideCount: number;
  extractedText: string;
  createdAt: string;
}

export interface GeneratedQuestionDraft {
  course: CourseName;
  type: ExamType;
  difficulty?: QuestionDifficulty;
  question: string;
  code: string | null;
  options: [string, string, string, string];
  answer: number;
  explanation: string;
}

export interface GenerateQuestionsResponse {
  engine: "gemini" | "local-fallback";
  questions: GeneratedQuestionDraft[];
  note?: string;
}
