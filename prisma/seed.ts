import { PrismaClient, Prisma } from "@prisma/client";
import { SEED_CP_PROBLEMS, SEED_QUESTIONS } from "../src/lib/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Memulai seeding database BINUS Exam & Quiz Practice...");

  for (const q of SEED_QUESTIONS) {
    await prisma.question.upsert({
      where: { id: q.id },
      update: {
        course: q.course,
        type: q.type,
        question: q.question,
        code: q.code,
        options: q.options as unknown as Prisma.InputJsonValue,
        answer: q.answer,
        explanation: q.explanation,
      },
      create: {
        id: q.id,
        course: q.course,
        type: q.type,
        question: q.question,
        code: q.code,
        options: q.options as unknown as Prisma.InputJsonValue,
        answer: q.answer,
        explanation: q.explanation,
      },
    });
  }

  for (const p of SEED_CP_PROBLEMS) {
    await prisma.cPProblem.upsert({
      where: { id: p.id },
      update: {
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
      },
      create: {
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
      },
    });
  }

  console.log(
    `Seeding selesai: ${SEED_QUESTIONS.length} soal ujian & ${SEED_CP_PROBLEMS.length} soal CP bahasa C.`
  );
}

main()
  .catch((err) => {
    console.error("Gagal menjalankan seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
