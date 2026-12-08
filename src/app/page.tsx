import { Suspense } from "react";
import { connection } from "next/server";
import { BinusPracticeApp } from "@/components/binus-practice-app";
import { listCPProblems, listMaterials, listQuestions } from "@/lib/store";

async function PracticeAppLoader() {
  await connection();
  const [questionsRes, cpProblemsRes, materialsRes] = await Promise.all([
    listQuestions(),
    listCPProblems(),
    listMaterials(),
  ]);

  return (
    <BinusPracticeApp
      initialQuestions={questionsRes.data}
      initialCPProblems={cpProblemsRes.data}
      initialMaterials={materialsRes.data}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090A0C] flex items-center justify-center text-sm text-[#9CA3AF]">
          Memuat BINUS Exam &amp; Quiz Practice...
        </div>
      }
    >
      <PracticeAppLoader />
    </Suspense>
  );
}
