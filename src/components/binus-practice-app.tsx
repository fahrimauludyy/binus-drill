"use client";

import * as React from "react";
import { toast } from "sonner";
import { CPArena } from "@/components/cp-arena";
import { ExamRoom, type ActiveExamSession } from "@/components/exam-room";
import { Sidebar, type AppTab } from "@/components/sidebar";
import { PracticeLauncher } from "@/components/practice-launcher";
import { QuestionBank } from "@/components/question-bank";
import {
  GUEST_SESSION_STORAGE_KEY,
  generateGuestSessionKey,
} from "@/lib/auth";
import type {
  CPProblemDTO,
  LastScoreSummary,
  PracticeHistoryEntry,
  PracticeSessionConfig,
  QuestionDTO,
  StudyMaterialDTO,
} from "@/lib/types";

const WRONG_IDS_STORAGE_KEY = "binus_exam_wrong_ids_v1";
const SOLVED_CP_STORAGE_KEY = "binus_exam_solved_cp_v1";
const LAST_SCORE_STORAGE_KEY = "binus_exam_last_score_v1";
const PRACTICE_HISTORY_STORAGE_KEY = "binus_exam_practice_history_v1";

interface BinusPracticeAppProps {
  initialQuestions: QuestionDTO[];
  initialCPProblems: CPProblemDTO[];
  initialMaterials: StudyMaterialDTO[];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function BinusPracticeApp({
  initialQuestions,
  initialCPProblems,
  initialMaterials,
}: BinusPracticeAppProps) {
  const [activeTab, setActiveTab] = React.useState<AppTab>("launcher");
  const [questions, setQuestions] =
    React.useState<QuestionDTO[]>(initialQuestions);
  const [cpProblems, setCPProblems] =
    React.useState<CPProblemDTO[]>(initialCPProblems);
  const [materials, setMaterials] =
    React.useState<StudyMaterialDTO[]>(initialMaterials);

  const [sessionKey, setSessionKey] = React.useState<string>("guest_default");
  const [wrongQuestionIds, setWrongQuestionIds] = React.useState<string[]>([]);
  const [solvedCPIds, setSolvedCPIds] = React.useState<string[]>([]);
  const [lastScore, setLastScore] = React.useState<LastScoreSummary | null>(
    null
  );
  const [practiceHistory, setPracticeHistory] = React.useState<
    PracticeHistoryEntry[]
  >([]);
  const [examSession, setExamSession] =
    React.useState<ActiveExamSession | null>(null);

  // Inisialisasi Guest Session & sinkronisasi riwayat dari localStorage + API
  React.useEffect(() => {
    let key = localStorage.getItem(GUEST_SESSION_STORAGE_KEY);
    if (!key) {
      key = generateGuestSessionKey();
      localStorage.setItem(GUEST_SESSION_STORAGE_KEY, key);
    }
    setSessionKey(key);

    try {
      const savedWrong = localStorage.getItem(WRONG_IDS_STORAGE_KEY);
      if (savedWrong) setWrongQuestionIds(JSON.parse(savedWrong));
      const savedSolved = localStorage.getItem(SOLVED_CP_STORAGE_KEY);
      if (savedSolved) setSolvedCPIds(JSON.parse(savedSolved));
      const savedScore = localStorage.getItem(LAST_SCORE_STORAGE_KEY);
      let parsedLastScore: LastScoreSummary | null = null;
      if (savedScore) {
        parsedLastScore = JSON.parse(savedScore);
        setLastScore(parsedLastScore);
      }
      const savedHistory = localStorage.getItem(PRACTICE_HISTORY_STORAGE_KEY);
      if (savedHistory) {
        const parsedHist = JSON.parse(savedHistory);
        if (Array.isArray(parsedHist)) {
          setPracticeHistory(parsedHist);
        }
      } else if (parsedLastScore) {
        const migrated: PracticeHistoryEntry[] = [
          { id: "hist-migrated", ...parsedLastScore },
        ];
        setPracticeHistory(migrated);
        localStorage.setItem(
          PRACTICE_HISTORY_STORAGE_KEY,
          JSON.stringify(migrated)
        );
      }
    } catch {
      // ignore corrupted storage
    }

    // Sinkronkan dari API backend (Prisma / fallback)
    fetch(`/api/session/wrong?sessionKey=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.questionIds) && data.questionIds.length > 0) {
          setWrongQuestionIds((prev) => {
            const merged = Array.from(new Set([...prev, ...data.questionIds]));
            localStorage.setItem(WRONG_IDS_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      })
      .catch(() => {});

    fetch(`/api/session/submissions?sessionKey=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (
          data &&
          Array.isArray(data.solvedProblemIds) &&
          data.solvedProblemIds.length > 0
        ) {
          setSolvedCPIds((prev) => {
            const merged = Array.from(
              new Set([...prev, ...data.solvedProblemIds])
            );
            localStorage.setItem(SOLVED_CP_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      })
      .catch(() => {});
  }, []);

  const persistWrongUpdates = React.useCallback(
    (wrongToAdd: string[], resolvedToRemove: string[]) => {
      setWrongQuestionIds((prev) => {
        const nextSet = new Set(prev);
        for (const id of wrongToAdd) nextSet.add(id);
        for (const id of resolvedToRemove) nextSet.delete(id);
        const nextArr = Array.from(nextSet);
        localStorage.setItem(WRONG_IDS_STORAGE_KEY, JSON.stringify(nextArr));
        return nextArr;
      });

      if (sessionKey && (wrongToAdd.length > 0 || resolvedToRemove.length > 0)) {
        fetch("/api/session/wrong", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionKey,
            questionIds: wrongToAdd,
            resolvedIds: resolvedToRemove,
          }),
        }).catch(() => {});
      }
    },
    [sessionKey]
  );

  const finalizeExamSession = React.useCallback(
    (current: ActiveExamSession, autoByTimeout = false) => {
      if (current.submitted) return current;

      const durationSeconds = Math.max(
        1,
        Math.round((Date.now() - current.startedAt) / 1000)
      );
      const wrongIds: string[] = [];
      const correctIds: string[] = [];

      for (const q of current.questions) {
        const ans = current.answers[q.id];
        if (ans === q.answer) {
          correctIds.push(q.id);
        } else {
          wrongIds.push(q.id);
        }
      }

      persistWrongUpdates(wrongIds, correctIds);

      const total = current.questions.length;
      const scorePercent =
        total > 0 ? Math.round((correctIds.length / total) * 100) : 0;
      const summary: LastScoreSummary = {
        scorePercent,
        correct: correctIds.length,
        total,
        label: current.label,
        mode: current.mode,
        durationSeconds,
        completedAt: new Date().toISOString(),
      };
      setLastScore(summary);
      localStorage.setItem(LAST_SCORE_STORAGE_KEY, JSON.stringify(summary));

      const historyEntry: PracticeHistoryEntry = {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...summary,
      };
      setPracticeHistory((prev) => {
        const next = [...prev, historyEntry].slice(-300);
        localStorage.setItem(
          PRACTICE_HISTORY_STORAGE_KEY,
          JSON.stringify(next)
        );
        return next;
      });

      if (autoByTimeout) {
        toast.warning("Waktu simulasi habis! Jawaban otomatis dinilai.");
      } else {
        toast.success(`Sesi selesai! Skor kamu: ${scorePercent}%.`);
      }

      return {
        ...current,
        submitted: true,
        finishedDurationSeconds: durationSeconds,
      };
    },
    [persistWrongUpdates]
  );

  // Timer hitung mundur khusus Simulasi Ujian
  React.useEffect(() => {
    if (
      !examSession ||
      examSession.submitted ||
      examSession.mode !== "exam" ||
      examSession.remainingSeconds === null
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setExamSession((prev) => {
        if (!prev || prev.submitted || prev.remainingSeconds === null) {
          return prev;
        }
        if (prev.remainingSeconds <= 1) {
          return finalizeExamSession({ ...prev, remainingSeconds: 0 }, true);
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1,
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    examSession?.id,
    examSession?.submitted,
    examSession?.mode,
    finalizeExamSession,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStartSession = (config: PracticeSessionConfig) => {
    const wrongSet = new Set(wrongQuestionIds);
    let pool = questions.filter((q) => {
      if (config.mode === "wrong_review" && !wrongSet.has(q.id)) return false;
      if (config.course !== "ALL" && q.course !== config.course) return false;
      if (config.type !== "ALL" && q.type !== config.type) return false;
      if (config.difficulty !== "ALL" && q.difficulty !== config.difficulty)
        return false;
      return true;
    });

    if (pool.length === 0) {
      toast.error("Tidak ada soal yang cocok dengan pengaturan sesi.");
      return;
    }

    if (config.shuffle) {
      pool = shuffleArray(pool);
    }

    if (config.count !== "ALL") {
      pool = pool.slice(0, Math.max(1, Number(config.count)));
    }

    const qpm = Math.min(5, Math.max(0.2, config.questionsPerMinute || 1));
    const timeLimit =
      config.mode === "exam"
        ? Math.max(30, Math.round((pool.length / qpm) * 60))
        : null;
    const newSession: ActiveExamSession = {
      id: `sess-${Date.now()}`,
      label:
        config.label ??
        `${config.course === "ALL" ? "Semua Mata Kuliah" : config.course} · ${
          config.type === "ALL" ? "Semua Tipe" : config.type
        }`,
      mode: config.mode,
      questions: pool,
      answers: {},
      flagged: {},
      currentIndex: 0,
      startedAt: Date.now(),
      timeLimitSeconds: timeLimit,
      remainingSeconds: timeLimit,
      questionsPerMinute: config.mode === "exam" ? qpm : null,
      submitted: false,
      finishedDurationSeconds: null,
    };

    setExamSession(newSession);
    setActiveTab("exam");
    toast.success(`Sesi dimulai (${pool.length} soal). Selamat mengerjakan!`);
  };

  const handleRetryWrongQuestions = (wrongQuestions: QuestionDTO[]) => {
    if (wrongQuestions.length === 0) return;
    const newSession: ActiveExamSession = {
      id: `retry-${Date.now()}`,
      label: "Review Soal Salah",
      mode: "wrong_review",
      questions: shuffleArray(wrongQuestions),
      answers: {},
      flagged: {},
      currentIndex: 0,
      startedAt: Date.now(),
      timeLimitSeconds: null,
      remainingSeconds: null,
      questionsPerMinute: null,
      submitted: false,
      finishedDurationSeconds: null,
    };
    setExamSession(newSession);
    setActiveTab("exam");
    toast.info(`Mengulang ${wrongQuestions.length} soal yang sebelumnya salah.`);
  };

  const handleSelectAnswer = (questionId: string, optionIndex: number) => {
    setExamSession((prev) => {
      if (!prev || prev.submitted) return prev;
      const targetQ = prev.questions.find((q) => q.id === questionId);
      if (targetQ && prev.mode !== "exam") {
        // Pada Mode Santai / Review Salah, langsung catat salah/benar untuk statistik
        if (optionIndex === targetQ.answer) {
          persistWrongUpdates([], [questionId]);
        } else {
          persistWrongUpdates([questionId], []);
        }
      }
      return {
        ...prev,
        answers: {
          ...prev.answers,
          [questionId]: optionIndex,
        },
      };
    });
  };

  const handleToggleFlag = (questionId: string) => {
    setExamSession((prev) => {
      if (!prev || prev.submitted) return prev;
      return {
        ...prev,
        flagged: {
          ...prev.flagged,
          [questionId]: !prev.flagged[questionId],
        },
      };
    });
  };

  const handleNavigateIndex = (index: number) => {
    setExamSession((prev) => {
      if (!prev) return prev;
      const clamped = Math.max(0, Math.min(index, prev.questions.length - 1));
      return { ...prev, currentIndex: clamped };
    });
  };

  const handleSubmitSession = () => {
    setExamSession((prev) => (prev ? finalizeExamSession(prev, false) : prev));
  };

  const handleProblemSolved = (problemId: string) => {
    setSolvedCPIds((prev) => {
      if (prev.includes(problemId)) return prev;
      const next = [...prev, problemId];
      localStorage.setItem(SOLVED_CP_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#090A0C] text-[#F3F4F6]">
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        hasActiveExam={Boolean(examSession && !examSession.submitted)}
        totalQuestions={questions.length}
        solvedCPCount={solvedCPIds.length}
        totalCPCount={cpProblems.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {activeTab === "launcher" && (
            <PracticeLauncher
              questions={questions}
              wrongQuestionIds={wrongQuestionIds}
              lastScore={lastScore}
              practiceHistory={practiceHistory}
              onStartSession={handleStartSession}
            />
          )}

          {activeTab === "exam" && (
            <ExamRoom
              session={examSession}
              onSelectAnswer={handleSelectAnswer}
              onToggleFlag={handleToggleFlag}
              onNavigateIndex={handleNavigateIndex}
              onSubmitSession={handleSubmitSession}
              onRetryWrongQuestions={handleRetryWrongQuestions}
              onGoToLauncher={() => setActiveTab("launcher")}
            />
          )}

          {activeTab === "bank" && (
            <QuestionBank
              questions={questions}
              materials={materials}
              onQuestionsImported={(added) =>
                setQuestions((prev) => [...added, ...prev])
              }
              onQuestionDeleted={(id) => {
                setQuestions((prev) => prev.filter((q) => q.id !== id));
                setWrongQuestionIds((prev) => prev.filter((wid) => wid !== id));
              }}
              onMaterialCreated={(m) => setMaterials((prev) => [m, ...prev])}
              onMaterialDeleted={(id) =>
                setMaterials((prev) => prev.filter((m) => m.id !== id))
              }
            />
          )}

          {activeTab === "cp" && (
            <CPArena
              problems={cpProblems}
              solvedProblemIds={solvedCPIds}
              sessionKey={sessionKey}
              onProblemCreated={(p) => setCPProblems((prev) => [...prev, p])}
              onProblemSolved={handleProblemSolved}
            />
          )}
        </main>

        <footer className="border-t border-[#22262E] bg-[#090A0C] py-5">
          <div className="mx-auto flex max-w-[1480px] flex-col gap-2 px-4 text-xs text-[#5C6470] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
            <span>
              BINUS Exam &amp; Quiz Practice — Platform Latihan Mandiri Computer Science
            </span>
            <span>
              5 Mata Kuliah Inti · Bank Soal JSON · Arena Competitive Programming C
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
