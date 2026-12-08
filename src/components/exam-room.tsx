"use client";

import * as React from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Flag,
  HelpCircle,
  Keyboard,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { OPTION_LABELS } from "@/lib/constants";
import type { PracticeMode, QuestionDTO } from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

export interface ActiveExamSession {
  id: string;
  label: string;
  mode: PracticeMode;
  questions: QuestionDTO[];
  answers: Record<string, number>;
  flagged: Record<string, boolean>;
  currentIndex: number;
  startedAt: number;
  timeLimitSeconds: number | null;
  remainingSeconds: number | null;
  questionsPerMinute?: number | null;
  submitted: boolean;
  finishedDurationSeconds: number | null;
}

function getDifficultyBadgeVariant(difficulty?: string) {
  if (difficulty === "Easy") return "emerald" as const;
  if (difficulty === "Hard") return "destructive" as const;
  return "warning" as const;
}

interface ExamRoomProps {
  session: ActiveExamSession | null;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onToggleFlag: (questionId: string) => void;
  onNavigateIndex: (index: number) => void;
  onSubmitSession: () => void;
  onRetryWrongQuestions: (wrongQuestions: QuestionDTO[]) => void;
  onGoToLauncher: () => void;
}

const MODE_LABELS: Record<PracticeMode, string> = {
  relaxed: "Mode Santai",
  exam: "Simulasi Ujian",
  wrong_review: "Review Salah",
};

export function ExamRoom({
  session,
  onSelectAnswer,
  onToggleFlag,
  onNavigateIndex,
  onSubmitSession,
  onRetryWrongQuestions,
  onGoToLauncher,
}: ExamRoomProps) {
  // Keyboard shortcuts: A/B/C/D memilih jawaban, Left/Right pindah soal
  React.useEffect(() => {
    if (!session || session.submitted) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const currentQuestion = session.questions[session.currentIndex];
      if (!currentQuestion) return;

      const key = e.key.toLowerCase();
      if (key === "arrowleft") {
        e.preventDefault();
        if (session.currentIndex > 0) {
          onNavigateIndex(session.currentIndex - 1);
        }
      } else if (key === "arrowright") {
        e.preventDefault();
        if (session.currentIndex < session.questions.length - 1) {
          onNavigateIndex(session.currentIndex + 1);
        }
      } else if (key === "a" || key === "b" || key === "c" || key === "d") {
        const optionIdx = key.charCodeAt(0) - 97;
        // Pada mode santai, jika sudah memilih tetap izinkan atau kunci? Biarkan bisa langsung pilih jika belum dijawab atau ganti pada Simulasi Ujian.
        if (
          session.mode === "exam" ||
          session.answers[currentQuestion.id] === undefined
        ) {
          e.preventDefault();
          onSelectAnswer(currentQuestion.id, optionIdx);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [session, onNavigateIndex, onSelectAnswer]);

  if (!session || session.questions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#22262E] bg-[#111317] px-6 py-20 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#22262E] bg-[#090A0C] text-[#10B981]">
          <HelpCircle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-semibold text-[#F3F4F6]">
          Belum Ada Sesi Latihan Aktif
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#9CA3AF] leading-relaxed">
          Pilih mata kuliah, fokus evaluasi, dan mode latihan di halaman Mulai Latihan untuk membuka Ruang Ujian.
        </p>
        <Button className="mt-6" onClick={onGoToLauncher}>
          <Compass className="h-4 w-4" />
          Buka Mulai Latihan
        </Button>
      </div>
    );
  }

  // ===================== LAYAR HASIL & REVIEW =====================
  if (session.submitted) {
    const total = session.questions.length;
    const correctList = session.questions.filter(
      (q) => session.answers[q.id] === q.answer
    );
    const wrongList = session.questions.filter(
      (q) => session.answers[q.id] !== q.answer
    );
    const scorePercent = total > 0 ? Math.round((correctList.length / total) * 100) : 0;
    const duration = session.finishedDurationSeconds ?? 0;

    return (
      <div className="space-y-6">
        {/* Ringkasan Skor */}
        <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="emerald">{MODE_LABELS[session.mode]}</Badge>
                <Badge variant="muted">{session.label}</Badge>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#F3F4F6] sm:text-3xl">
                Hasil &amp; Review Sesi Latihan
              </h1>
              <p className="text-sm text-[#9CA3AF]">
                {scorePercent >= 80
                  ? "Performa sangat baik! Pertahankan konsistensi latihanmu."
                  : scorePercent >= 60
                  ? "Cukup baik. Tinjau kembali pembahasan pada soal yang masih keliru."
                  : "Perlu penguatan konsep. Ulangi soal yang salah untuk meningkatkan pemahaman."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="rounded-2xl border border-[#22262E] bg-[#090A0C] px-5 py-3.5 text-center min-w-[116px]">
                <div className="text-xs text-[#9CA3AF]">Skor Akhir</div>
                <div
                  className={cn(
                    "mt-1 font-mono text-3xl font-bold tabular-nums",
                    scorePercent >= 75
                      ? "text-[#10B981]"
                      : scorePercent >= 50
                      ? "text-[#F59E0B]"
                      : "text-[#EF4444]"
                  )}
                >
                  {scorePercent}%
                </div>
              </div>

              <div className="rounded-2xl border border-[#22262E] bg-[#090A0C] px-5 py-3.5 text-center min-w-[116px]">
                <div className="text-xs text-[#9CA3AF]">Benar / Total</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#F3F4F6]">
                  {correctList.length}
                  <span className="text-[#5C6470]">/{total}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#22262E] bg-[#090A0C] px-5 py-3.5 text-center min-w-[116px]">
                <div className="text-xs text-[#9CA3AF]">Durasi</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#F3F4F6]">
                  {formatDuration(duration)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#22262E] pt-5">
            {wrongList.length > 0 && (
              <Button
                variant="warning"
                onClick={() => onRetryWrongQuestions(wrongList)}
              >
                <RotateCcw className="h-4 w-4" />
                Ulangi Soal yang Salah ({wrongList.length})
              </Button>
            )}
            <Button onClick={onGoToLauncher}>
              <Compass className="h-4 w-4" />
              Latihan Paket Lain
            </Button>
          </div>
        </section>

        {/* Daftar Pembahasan Lengkap */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#F3F4F6]">
            Pembahasan Lengkap ({total} Soal)
          </h2>

          <div className="space-y-4">
            {session.questions.map((q, idx) => {
              const userAns = session.answers[q.id];
              const isCorrect = userAns === q.answer;
              const isUnanswered = userAns === undefined;

              return (
                <article
                  key={q.id}
                  className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-[#22262E] bg-[#090A0C] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#F3F4F6]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <Badge variant="default">{q.course}</Badge>
                      <Badge variant="muted">{q.type}</Badge>
                      {q.difficulty && (
                        <Badge variant={getDifficultyBadgeVariant(q.difficulty)}>
                          {q.difficulty}
                        </Badge>
                      )}
                    </div>
                    {isCorrect ? (
                      <Badge variant="emerald">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Benar
                      </Badge>
                    ) : isUnanswered ? (
                      <Badge variant="warning">Tidak Dijawab</Badge>
                    ) : (
                      <Badge variant="destructive">
                        <XCircle className="h-3.5 w-3.5" />
                        Salah
                      </Badge>
                    )}
                  </div>

                  <p className="text-sm sm:text-base font-medium leading-relaxed text-[#F3F4F6]">
                    {q.question}
                  </p>

                  {q.code && <CodeBlock code={q.code} label="Kode Soal" />}

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isRightOption = oIdx === q.answer;
                      const isUserWrong = oIdx === userAns && !isRightOption;
                      return (
                        <div
                          key={oIdx}
                          className={cn(
                            "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm",
                            isRightOption
                              ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#F3F4F6]"
                              : isUserWrong
                              ? "border-[#EF4444]/50 bg-[#EF4444]/10 text-[#F3F4F6]"
                              : "border-[#22262E] bg-[#090A0C] text-[#9CA3AF]"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold",
                              isRightOption
                                ? "bg-[#10B981] text-[#052E1F]"
                                : isUserWrong
                                ? "bg-[#EF4444] text-white"
                                : "bg-[#181B20] text-[#9CA3AF]"
                            )}
                          >
                            {OPTION_LABELS[oIdx]}
                          </span>
                          <span className="leading-relaxed">{opt}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div
                    className={cn(
                      "rounded-xl border border-[#22262E] border-l-4 bg-[#090A0C] p-4",
                      isCorrect ? "border-l-[#10B981]" : "border-l-[#EF4444]"
                    )}
                  >
                    <div className="text-xs font-semibold uppercase tracking-wide text-[#9CA3AF]">
                      Pembahasan
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#F3F4F6]">
                      {q.explanation}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ===================== SESI UJIAN AKTIF =====================
  const currentQ = session.questions[session.currentIndex];
  const answeredCount = Object.keys(session.answers).length;
  const selectedAnswer = session.answers[currentQ.id];
  const isFlagged = Boolean(session.flagged[currentQ.id]);
  const showInstantFeedback =
    (session.mode === "relaxed" || session.mode === "wrong_review") &&
    selectedAnswer !== undefined;
  const isCurrentCorrect = selectedAnswer === currentQ.answer;

  const isTimerLow =
    session.mode === "exam" &&
    session.remainingSeconds !== null &&
    session.timeLimitSeconds !== null &&
    (session.remainingSeconds <= 60 ||
      session.remainingSeconds <= session.timeLimitSeconds * 0.2);

  return (
    <div className="space-y-5">
      {/* Header Sesi & Navigasi Nomor Soal */}
      <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold text-[#F3F4F6] sm:text-lg">
                {session.label}
              </h1>
              <Badge variant="emerald">{MODE_LABELS[session.mode]}</Badge>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Progres terjawab:{" "}
              <span className="font-mono font-semibold tabular-nums text-[#F3F4F6]">
                {answeredCount} / {session.questions.length}
              </span>{" "}
              soal
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {session.mode === "exam" && session.remainingSeconds !== null && (
              <div
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-sm font-semibold tabular-nums",
                  isTimerLow
                    ? "border-[#F59E0B]/50 bg-[#F59E0B]/12 text-[#F59E0B]"
                    : "border-[#22262E] bg-[#090A0C] text-[#F3F4F6]"
                )}
              >
                <Clock className="h-4 w-4" />
                <span>{formatDuration(session.remainingSeconds)}</span>
                {session.questionsPerMinute && (
                  <span className="border-l border-[#22262E] pl-2 text-[11px] font-normal text-[#9CA3AF]">
                    {session.questionsPerMinute} soal/mnt
                  </span>
                )}
              </div>
            )}

            <Button onClick={onSubmitSession}>
              <Send className="h-4 w-4" />
              Selesai &amp; Nilai
            </Button>
          </div>
        </div>

        {/* Deretan Tombol Nomor Soal */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#22262E] pt-3.5">
          {session.questions.map((q, idx) => {
            const ans = session.answers[q.id];
            const isCurrent = idx === session.currentIndex;
            const flag = Boolean(session.flagged[q.id]);
            const instantCorrect =
              session.mode !== "exam" && ans !== undefined && ans === q.answer;
            const instantWrong =
              session.mode !== "exam" && ans !== undefined && ans !== q.answer;
            const examAnswered = session.mode === "exam" && ans !== undefined;

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => onNavigateIndex(idx)}
                className={cn(
                  "relative flex h-9 w-10 items-center justify-center rounded-xl border font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                  instantCorrect
                    ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]"
                    : instantWrong
                    ? "border-[#EF4444]/50 bg-[#EF4444]/15 text-[#F87171]"
                    : flag
                    ? "border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#FBBF24]"
                    : examAnswered
                    ? "border-[#10B981]/40 bg-[#181B20] text-[#F3F4F6]"
                    : "border-[#22262E] bg-[#090A0C] text-[#9CA3AF] hover:bg-[#181B20] hover:text-[#F3F4F6]",
                  isCurrent && "ring-2 ring-[#F3F4F6]/80 ring-offset-2 ring-offset-[#111317]"
                )}
                title={`Soal ${idx + 1}${flag ? " (Ditandai ragu)" : ""}`}
              >
                {String(idx + 1).padStart(2, "0")}
                {flag && (
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Kartu Soal Utama */}
      <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22262E] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg border border-[#22262E] bg-[#090A0C] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#10B981]">
              Soal {String(session.currentIndex + 1).padStart(2, "0")} /{" "}
              {String(session.questions.length).padStart(2, "0")}
            </span>
            <Badge variant="default">{currentQ.course}</Badge>
            <Badge variant="muted">{currentQ.type}</Badge>
            {currentQ.difficulty && (
              <Badge variant={getDifficultyBadgeVariant(currentQ.difficulty)}>
                {currentQ.difficulty}
              </Badge>
            )}
          </div>

          <Button
            variant={isFlagged ? "warning" : "outline"}
            size="sm"
            onClick={() => onToggleFlag(currentQ.id)}
          >
            <Flag className="h-3.5 w-3.5" />
            {isFlagged ? "Ditandai Ragu" : "Tandai Ragu"}
          </Button>
        </div>

        {/* Teks Pertanyaan & Blok Kode */}
        <div className="space-y-4">
          <h2 className="text-base font-medium leading-relaxed text-[#F3F4F6] sm:text-lg">
            {currentQ.question}
          </h2>
          {currentQ.code && (
            <CodeBlock code={currentQ.code} label="Potongan Kode" />
          )}
        </div>

        {/* 4 Pilihan Jawaban */}
        <div className="space-y-3">
          {currentQ.options.map((optionText, idx) => {
            const isSelected = selectedAnswer === idx;
            const isCorrectOpt = idx === currentQ.answer;
            const lockedInRelaxed = showInstantFeedback;

            let cardStyle =
              "border-[#22262E] bg-[#090A0C] text-[#F3F4F6] hover:bg-[#181B20] hover:border-[#323846]";
            let badgeStyle = "bg-[#181B20] text-[#9CA3AF] border-[#22262E]";

            if (showInstantFeedback) {
              if (isCorrectOpt) {
                cardStyle = "border-[#10B981] bg-[#10B981]/12 text-[#F3F4F6]";
                badgeStyle = "bg-[#10B981] text-[#052E1F] border-[#10B981]";
              } else if (isSelected && !isCorrectOpt) {
                cardStyle = "border-[#EF4444] bg-[#EF4444]/12 text-[#F3F4F6]";
                badgeStyle = "bg-[#EF4444] text-white border-[#EF4444]";
              } else {
                cardStyle = "border-[#22262E] bg-[#090A0C]/60 text-[#9CA3AF]";
              }
            } else if (isSelected) {
              cardStyle = "border-[#10B981] bg-[#10B981]/10 text-[#F3F4F6]";
              badgeStyle = "bg-[#10B981] text-[#052E1F] border-[#10B981]";
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={lockedInRelaxed}
                onClick={() => onSelectAnswer(currentQ.id, idx)}
                className={cn(
                  "flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors",
                  lockedInRelaxed ? "cursor-default" : "cursor-pointer",
                  cardStyle
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold",
                    badgeStyle
                  )}
                >
                  {OPTION_LABELS[idx]}
                </span>
                <span className="flex-1 text-sm sm:text-[15px] leading-relaxed">
                  {optionText}
                </span>
                {showInstantFeedback && isCorrectOpt && (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#10B981]" />
                )}
                {showInstantFeedback && isSelected && !isCorrectOpt && (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Panel Pembahasan Instan (Mode Santai / Review Salah) */}
        {showInstantFeedback && (
          <div
            className={cn(
              "rounded-xl border border-[#22262E] border-l-4 bg-[#090A0C] p-4 sm:p-5",
              isCurrentCorrect ? "border-l-[#10B981]" : "border-l-[#EF4444]"
            )}
          >
            <div className="flex items-center gap-2">
              {isCurrentCorrect ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                  <span className="text-sm font-semibold text-[#10B981]">
                    Jawaban Benar!
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-[#EF4444]" />
                  <span className="text-sm font-semibold text-[#EF4444]">
                    Jawaban Kurang Tepat — Kunci Jawaban:{" "}
                    {OPTION_LABELS[currentQ.answer]}
                  </span>
                </>
              )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#F3F4F6]">
              {currentQ.explanation}
            </p>
          </div>
        )}

        {/* Footer Navigasi & Shortcut Info */}
        <div className="flex flex-col gap-3 border-t border-[#22262E] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center gap-2 text-xs text-[#5C6470]">
            <Keyboard className="h-3.5 w-3.5" />
            <span>
              Pintasan keyboard:{" "}
              <kbd className="rounded border border-[#22262E] bg-[#090A0C] px-1.5 py-0.5 font-mono text-[11px] text-[#9CA3AF]">
                A
              </kbd>
              –
              <kbd className="rounded border border-[#22262E] bg-[#090A0C] px-1.5 py-0.5 font-mono text-[11px] text-[#9CA3AF]">
                D
              </kbd>{" "}
              pilih jawaban ·{" "}
              <kbd className="rounded border border-[#22262E] bg-[#090A0C] px-1.5 py-0.5 font-mono text-[11px] text-[#9CA3AF]">
                ←
              </kbd>{" "}
              <kbd className="rounded border border-[#22262E] bg-[#090A0C] px-1.5 py-0.5 font-mono text-[11px] text-[#9CA3AF]">
                →
              </kbd>{" "}
              pindah soal
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <Button
              variant="secondary"
              disabled={session.currentIndex === 0}
              onClick={() => onNavigateIndex(session.currentIndex - 1)}
            >
              <ArrowLeft className="h-4 w-4" />
              Sebelumnya
            </Button>

            {session.currentIndex < session.questions.length - 1 ? (
              <Button
                variant="secondary"
                onClick={() => onNavigateIndex(session.currentIndex + 1)}
              >
                Berikutnya
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={onSubmitSession}>
                <Send className="h-4 w-4" />
                Selesai &amp; Nilai
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
