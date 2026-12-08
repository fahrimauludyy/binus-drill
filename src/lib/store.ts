import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Prisma } from "@prisma/client";
import { inferQuestionDifficulty } from "./constants";
import { prisma } from "./prisma";
import { SEED_CP_PROBLEMS, SEED_QUESTIONS } from "./seed-data";
import type {
  CPProblemDTO,
  CPSubmissionDTO,
  CPTestCase,
  JudgeVerdict,
  QuestionDTO,
  StudyMaterialDTO,
} from "./types";

interface FallbackMemoryStore {
  questions: QuestionDTO[];
  cpProblems: CPProblemDTO[];
  wrongBySession: Map<string, Set<string>>;
  submissions: CPSubmissionDTO[];
  materials: StudyMaterialDTO[];
}

const LOCAL_MATERIALS_FILE = join(process.cwd(), "data", "local-materials.json");

function loadLocalMaterialsFile(): StudyMaterialDTO[] {
  try {
    if (!existsSync(LOCAL_MATERIALS_FILE)) return [];
    const raw = readFileSync(LOCAL_MATERIALS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudyMaterialDTO[]) : [];
  } catch {
    return [];
  }
}

function saveLocalMaterialsFile(materials: StudyMaterialDTO[]): void {
  try {
    const dir = join(process.cwd(), "data");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(LOCAL_MATERIALS_FILE, JSON.stringify(materials, null, 2), "utf8");
  } catch {
    // ignore filesystem errors in read-only environments
  }
}

const globalForFallback = globalThis as unknown as {
  __binusFallbackStore?: FallbackMemoryStore;
  __binusDbRetryAfter?: number;
};

const DB_RETRY_COOLDOWN_MS = 30_000;

function shouldSkipDbDial(): boolean {
  return (
    typeof globalForFallback.__binusDbRetryAfter === "number" &&
    Date.now() < globalForFallback.__binusDbRetryAfter
  );
}

function markDbUnavailable(): void {
  globalForFallback.__binusDbRetryAfter = Date.now() + DB_RETRY_COOLDOWN_MS;
}

class DbUnavailableSkipError extends Error {
  code = "P1001";
}

function ensureDbAttemptAllowed(): void {
  if (shouldSkipDbDial()) {
    throw new DbUnavailableSkipError("Database temporarily in fallback cooldown");
  }
}

function getFallbackStore(): FallbackMemoryStore {
  if (!globalForFallback.__binusFallbackStore) {
    const now = new Date().toISOString();
    globalForFallback.__binusFallbackStore = {
      questions: SEED_QUESTIONS.map((q) => ({
        ...q,
        options: [...q.options],
        createdAt: now,
      })),
      cpProblems: SEED_CP_PROBLEMS.map((p) => ({
        ...p,
        testCases: p.testCases.map((tc) => ({ ...tc })),
        createdAt: now,
      })),
      wrongBySession: new Map(),
      submissions: [],
      materials: loadLocalMaterialsFile(),
    };
  }

  const store = globalForFallback.__binusFallbackStore;
  if (!Array.isArray(store.materials)) {
    store.materials = loadLocalMaterialsFile();
  }
  if (!Array.isArray(store.submissions)) {
    store.submissions = [];
  }
  if (!(store.wrongBySession instanceof Map)) {
    store.wrongBySession = new Map();
  }
  const seedDiffById = new Map(SEED_QUESTIONS.map((q) => [q.id, q.difficulty]));
  store.questions = store.questions.map((q) => ({
    ...q,
    difficulty:
      q.difficulty || seedDiffById.get(q.id) || inferQuestionDifficulty(q.type),
  }));

  return store;
}

function isDatabaseUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: string }).name ?? "";
  const code = (err as { code?: string }).code ?? "";
  const message = (err as { message?: string }).message ?? "";
  return (
    name === "PrismaClientInitializationError" ||
    name === "PrismaClientRustPanicError" ||
    code === "P1001" ||
    code === "P1002" ||
    code === "P1003" ||
    code === "P2021" ||
    message.includes("Can't reach database server") ||
    message.includes("does not exist") ||
    message.includes("ECONNREFUSED")
  );
}

function mapQuestionRecord(q: {
  id: string;
  course: string;
  type: string;
  difficulty?: string;
  question: string;
  code: string | null;
  options: Prisma.JsonValue;
  answer: number;
  explanation: string;
  createdAt: Date;
}): QuestionDTO {
  const parsedOptions = Array.isArray(q.options)
    ? q.options.map((item) => String(item))
    : [];
  const seedMatch = SEED_QUESTIONS.find((s) => s.id === q.id);
  return {
    id: q.id,
    course: q.course,
    type: q.type,
    difficulty:
      q.difficulty ?? seedMatch?.difficulty ?? inferQuestionDifficulty(q.type),
    question: q.question,
    code: q.code,
    options: parsedOptions,
    answer: q.answer,
    explanation: q.explanation,
    createdAt: q.createdAt.toISOString(),
  };
}

function mapCPProblemRecord(p: {
  id: string;
  title: string;
  difficulty: string;
  topic: string;
  desc: string;
  inputFmt: string;
  outputFmt: string;
  testCases: Prisma.JsonValue;
  starter: string;
  solution: string;
  hint: string;
  createdAt: Date;
}): CPProblemDTO {
  const parsedCases: CPTestCase[] = Array.isArray(p.testCases)
    ? (p.testCases as unknown as CPTestCase[]).map((tc, index) => ({
        input: String(tc.input ?? ""),
        expectedOutput: String(tc.expectedOutput ?? ""),
        isSample: tc.isSample ?? index === 0,
      }))
    : [];
  return {
    id: p.id,
    title: p.title,
    difficulty: p.difficulty,
    topic: p.topic,
    desc: p.desc,
    inputFmt: p.inputFmt,
    outputFmt: p.outputFmt,
    testCases: parsedCases,
    starter: p.starter,
    solution: p.solution,
    hint: p.hint,
    createdAt: p.createdAt.toISOString(),
  };
}

export async function listQuestions(filters?: {
  course?: string;
  type?: string;
  search?: string;
}): Promise<{ data: QuestionDTO[]; storage: "postgres" | "fallback" }> {
  const course = filters?.course && filters.course !== "ALL" ? filters.course : undefined;
  const type = filters?.type && filters.type !== "ALL" ? filters.type : undefined;
  const search = filters?.search?.trim() || undefined;

  try {
    ensureDbAttemptAllowed();
    const records = await prisma.question.findMany({
      where: {
        ...(course ? { course } : {}),
        ...(type ? { type } : {}),
        ...(search
          ? {
              OR: [
                { question: { contains: search, mode: "insensitive" } },
                { explanation: { contains: search, mode: "insensitive" } },
                { course: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    if (records.length === 0 && !course && !type && !search) {
      // Seed otomatis sekali jika tabel PostgreSQL benar-benar kosong
      const count = await prisma.question.count();
      if (count === 0) {
        await prisma.question.createMany({
          data: SEED_QUESTIONS.map((q) => ({
            id: q.id,
            course: q.course,
            type: q.type,
            question: q.question,
            code: q.code,
            options: q.options as unknown as Prisma.InputJsonValue,
            answer: q.answer,
            explanation: q.explanation,
          })),
          skipDuplicates: true,
        });
        const seeded = await prisma.question.findMany({
          orderBy: { createdAt: "desc" },
        });
        return { data: seeded.map(mapQuestionRecord), storage: "postgres" };
      }
    }

    return { data: records.map(mapQuestionRecord), storage: "postgres" };
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const qLower = search?.toLowerCase();
    const filtered = store.questions.filter((q) => {
      if (course && q.course !== course) return false;
      if (type && q.type !== type) return false;
      if (
        qLower &&
        !q.question.toLowerCase().includes(qLower) &&
        !q.explanation.toLowerCase().includes(qLower) &&
        !q.course.toLowerCase().includes(qLower)
      ) {
        return false;
      }
      return true;
    });
    return { data: filtered, storage: "fallback" };
  }
}

export async function createQuestion(input: {
  course: string;
  type: string;
  difficulty?: string;
  question: string;
  code: string | null;
  options: string[];
  answer: number;
  explanation: string;
}): Promise<QuestionDTO> {
  const resolvedDifficulty =
    input.difficulty || inferQuestionDifficulty(input.type);
  try {
    ensureDbAttemptAllowed();
    const created = await prisma.question.create({
      data: {
        course: input.course,
        type: input.type,
        question: input.question,
        code: input.code,
        options: input.options as unknown as Prisma.InputJsonValue,
        answer: input.answer,
        explanation: input.explanation,
      },
    });
    return { ...mapQuestionRecord(created), difficulty: resolvedDifficulty };
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const item: QuestionDTO = {
      id: `q-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      difficulty: resolvedDifficulty,
      createdAt: new Date().toISOString(),
    };
    store.questions.unshift(item);
    return item;
  }
}

export async function importQuestions(
  items: Array<{
    course: string;
    type: string;
    difficulty?: string;
    question: string;
    code: string | null;
    options: string[];
    answer: number;
    explanation: string;
  }>
): Promise<{ importedCount: number; items: QuestionDTO[] }> {
  try {
    ensureDbAttemptAllowed();
    const created = await prisma.$transaction(
      items.map((item) =>
        prisma.question.create({
          data: {
            course: item.course,
            type: item.type,
            question: item.question,
            code: item.code,
            options: item.options as unknown as Prisma.InputJsonValue,
            answer: item.answer,
            explanation: item.explanation,
          },
        })
      )
    );
    return {
      importedCount: created.length,
      items: created.map((rec, idx) => ({
        ...mapQuestionRecord(rec),
        difficulty:
          items[idx]?.difficulty || inferQuestionDifficulty(rec.type),
      })),
    };
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const now = new Date().toISOString();
    const added: QuestionDTO[] = items.map((item, idx) => ({
      id: `q-import-${Date.now()}-${idx}`,
      ...item,
      difficulty: item.difficulty || inferQuestionDifficulty(item.type),
      createdAt: now,
    }));
    store.questions.unshift(...added);
    return { importedCount: added.length, items: added };
  }
}

export async function deleteQuestion(id: string): Promise<boolean> {
  try {
    ensureDbAttemptAllowed();
    await prisma.question.delete({ where: { id } });
    return true;
  } catch (err) {
    if ((err as { code?: string })?.code === "P2025") {
      return false;
    }
    if (!isDatabaseUnavailableError(err)) throw err;
    const store = getFallbackStore();
    const before = store.questions.length;
    store.questions = store.questions.filter((q) => q.id !== id);
    return store.questions.length < before;
  }
}

export async function listCPProblems(): Promise<{
  data: CPProblemDTO[];
  storage: "postgres" | "fallback";
}> {
  try {
    ensureDbAttemptAllowed();
    const count = await prisma.cPProblem.count();
    if (count === 0) {
      await prisma.cPProblem.createMany({
        data: SEED_CP_PROBLEMS.map((p) => ({
          id: p.id,
          title: p.title,
          difficulty: p.difficulty,
          topic: p.topic,
          desc: p.desc,
          inputFmt: p.inputFmt,
          outputFmt: p.outputFmt,
          testCases: p.testCases as unknown as Prisma.InputJsonValue,
          starter: p.starter,
          solution: p.solution,
          hint: p.hint,
        })),
        skipDuplicates: true,
      });
    }
    const records = await prisma.cPProblem.findMany({
      orderBy: { createdAt: "asc" },
    });
    return { data: records.map(mapCPProblemRecord), storage: "postgres" };
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    return { data: getFallbackStore().cpProblems, storage: "fallback" };
  }
}

export async function getCPProblemById(id: string): Promise<CPProblemDTO | null> {
  try {
    ensureDbAttemptAllowed();
    const record = await prisma.cPProblem.findUnique({ where: { id } });
    return record ? mapCPProblemRecord(record) : null;
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    return getFallbackStore().cpProblems.find((p) => p.id === id) ?? null;
  }
}

export async function createCPProblem(input: {
  title: string;
  difficulty: string;
  topic: string;
  desc: string;
  inputFmt: string;
  outputFmt: string;
  testCases: CPTestCase[];
  starter: string;
  solution: string;
  hint: string;
}): Promise<CPProblemDTO> {
  try {
    ensureDbAttemptAllowed();
    const created = await prisma.cPProblem.create({
      data: {
        title: input.title,
        difficulty: input.difficulty,
        topic: input.topic,
        desc: input.desc,
        inputFmt: input.inputFmt,
        outputFmt: input.outputFmt,
        testCases: input.testCases as unknown as Prisma.InputJsonValue,
        starter: input.starter,
        solution: input.solution,
        hint: input.hint,
      },
    });
    return mapCPProblemRecord(created);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const item: CPProblemDTO = {
      id: `cp-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    store.cpProblems.push(item);
    return item;
  }
}

export async function listWrongQuestionIds(sessionKey: string): Promise<string[]> {
  try {
    ensureDbAttemptAllowed();
    const rows = await prisma.wrongQuestion.findMany({
      where: { sessionKey },
      select: { questionId: true },
    });
    return rows.map((r) => r.questionId);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const set = getFallbackStore().wrongBySession.get(sessionKey);
    return set ? Array.from(set) : [];
  }
}

export async function syncWrongQuestions(
  sessionKey: string,
  wrongIds: string[],
  resolvedIds: string[]
): Promise<string[]> {
  try {
    ensureDbAttemptAllowed();
    if (wrongIds.length > 0) {
      await prisma.wrongQuestion.createMany({
        data: wrongIds.map((questionId) => ({ sessionKey, questionId })),
        skipDuplicates: true,
      });
    }
    if (resolvedIds.length > 0) {
      await prisma.wrongQuestion.deleteMany({
        where: {
          sessionKey,
          questionId: { in: resolvedIds },
        },
      });
    }
    return listWrongQuestionIds(sessionKey);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const set = store.wrongBySession.get(sessionKey) ?? new Set<string>();
    for (const id of wrongIds) set.add(id);
    for (const id of resolvedIds) set.delete(id);
    store.wrongBySession.set(sessionKey, set);
    return Array.from(set);
  }
}

export async function recordCPSubmission(input: {
  sessionKey: string;
  problemId: string;
  code: string;
  verdict: JudgeVerdict;
  passedCount: number;
  totalCount: number;
}): Promise<CPSubmissionDTO> {
  try {
    ensureDbAttemptAllowed();
    const created = await prisma.cPSubmission.create({
      data: {
        sessionKey: input.sessionKey,
        problemId: input.problemId,
        code: input.code,
        verdict: input.verdict,
        passedCount: input.passedCount,
        totalCount: input.totalCount,
      },
    });
    return {
      id: created.id,
      sessionKey: created.sessionKey,
      problemId: created.problemId,
      code: created.code,
      verdict: created.verdict as JudgeVerdict,
      passedCount: created.passedCount,
      totalCount: created.totalCount,
      createdAt: created.createdAt.toISOString(),
    };
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const item: CPSubmissionDTO = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    store.submissions.unshift(item);
    return item;
  }
}

export async function listSolvedCPProblemIds(sessionKey: string): Promise<string[]> {
  try {
    ensureDbAttemptAllowed();
    const rows = await prisma.cPSubmission.findMany({
      where: {
        sessionKey,
        verdict: "Accepted (AC)",
      },
      select: { problemId: true },
      distinct: ["problemId"],
    });
    return rows.map((r) => r.problemId);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    const solved = new Set<string>();
    for (const sub of getFallbackStore().submissions) {
      if (sub.sessionKey === sessionKey && sub.verdict === "Accepted (AC)") {
        solved.add(sub.problemId);
      }
    }
    return Array.from(solved);
  }
}

interface StudyMaterialRecord {
  id: string;
  title: string;
  course: string;
  category: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  slideCount: number;
  extractedText: string;
  createdAt: Date;
}

interface StudyMaterialDelegate {
  findMany: (args: Record<string, unknown>) => Promise<StudyMaterialRecord[]>;
  create: (args: { data: Omit<StudyMaterialRecord, "id" | "createdAt"> }) => Promise<StudyMaterialRecord>;
  delete: (args: { where: { id: string } }) => Promise<StudyMaterialRecord>;
}

function getStudyMaterialDelegate(): StudyMaterialDelegate | null {
  const client = prisma as unknown as {
    studyMaterial?: StudyMaterialDelegate;
  };
  return client.studyMaterial ?? null;
}

function mapMaterialRecord(m: StudyMaterialRecord): StudyMaterialDTO {
  return {
    id: m.id,
    title: m.title,
    course: m.course,
    category: m.category,
    fileName: m.fileName,
    fileType: m.fileType,
    fileSize: m.fileSize,
    slideCount: m.slideCount,
    extractedText: m.extractedText,
    createdAt: m.createdAt.toISOString(),
  };
}

export async function listMaterials(filters?: {
  course?: string;
  category?: string;
}): Promise<{ data: StudyMaterialDTO[]; storage: "postgres" | "fallback" }> {
  const course = filters?.course && filters.course !== "ALL" ? filters.course : undefined;
  const category =
    filters?.category && filters.category !== "ALL" ? filters.category : undefined;

  try {
    ensureDbAttemptAllowed();
    const delegate = getStudyMaterialDelegate();
    if (!delegate) throw new DbUnavailableSkipError("Prisma client belum diregenerate");

    const records = await delegate.findMany({
      where: {
        ...(course ? { course } : {}),
        ...(category ? { category } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    return { data: records.map(mapMaterialRecord), storage: "postgres" };
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const filtered = store.materials.filter((m) => {
      if (course && m.course !== course) return false;
      if (category && m.category !== category) return false;
      return true;
    });
    return { data: filtered, storage: "fallback" };
  }
}

export async function getMaterialsByIds(ids: string[]): Promise<StudyMaterialDTO[]> {
  if (ids.length === 0) return [];
  try {
    ensureDbAttemptAllowed();
    const delegate = getStudyMaterialDelegate();
    if (!delegate) throw new DbUnavailableSkipError("Prisma client belum diregenerate");

    const records = await delegate.findMany({
      where: { id: { in: ids } },
      orderBy: { createdAt: "asc" },
    });
    return records.map(mapMaterialRecord);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const idSet = new Set(ids);
    return getFallbackStore().materials.filter((m) => idSet.has(m.id));
  }
}

export async function createMaterial(input: {
  title: string;
  course: string;
  category: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  slideCount: number;
  extractedText: string;
}): Promise<StudyMaterialDTO> {
  try {
    ensureDbAttemptAllowed();
    const delegate = getStudyMaterialDelegate();
    if (!delegate) throw new DbUnavailableSkipError("Prisma client belum diregenerate");

    const created = await delegate.create({ data: input });
    return mapMaterialRecord(created);
  } catch (err) {
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const item: StudyMaterialDTO = {
      id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      createdAt: new Date().toISOString(),
    };
    store.materials.unshift(item);
    saveLocalMaterialsFile(store.materials);
    return item;
  }
}

export async function deleteMaterial(id: string): Promise<boolean> {
  try {
    ensureDbAttemptAllowed();
    const delegate = getStudyMaterialDelegate();
    if (!delegate) throw new DbUnavailableSkipError("Prisma client belum diregenerate");

    await delegate.delete({ where: { id } });
    return true;
  } catch (err) {
    if ((err as { code?: string })?.code === "P2025") {
      return false;
    }
    if (!isDatabaseUnavailableError(err)) throw err;
    markDbUnavailable();
    const store = getFallbackStore();
    const before = store.materials.length;
    store.materials = store.materials.filter((m) => m.id !== id);
    if (store.materials.length < before) {
      saveLocalMaterialsFile(store.materials);
      return true;
    }
    return false;
  }
}
