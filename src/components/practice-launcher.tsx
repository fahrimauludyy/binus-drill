"use client";

import * as React from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { ProgressChart } from "@/components/progress-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  COURSES,
  COURSE_METADATA,
  DIFFICULTY_LABELS,
  EXAM_TYPES,
  QUESTION_DIFFICULTIES,
} from "@/lib/constants";
import type {
  LastScoreSummary,
  PracticeHistoryEntry,
  PracticeMode,
  PracticeSessionConfig,
  QuestionDTO,
} from "@/lib/types";
import { cn, formatDuration } from "@/lib/utils";

interface PracticeLauncherProps {
  questions: QuestionDTO[];
  wrongQuestionIds: string[];
  lastScore: LastScoreSummary | null;
  practiceHistory: PracticeHistoryEntry[];
  onStartSession: (config: PracticeSessionConfig) => void;
}

const MODE_CARDS: Array<{
  id: PracticeMode;
  title: string;
  description: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "relaxed",
    title: "Mode Santai",
    description:
      "Pembahasan langsung muncul setiap kali kamu memilih jawaban. Cocok untuk belajar konsep mendalam.",
    badge: "Pembahasan Instan",
    icon: Sparkles,
  },
  {
    id: "exam",
    title: "Simulasi Ujian",
    description:
      "Dilengkapi timer hitung mundur (1 menit per soal). Skor dan pembahasan baru tampil setelah submit.",
    badge: "Timer 1 mnt/soal",
    icon: Clock,
  },
  {
    id: "wrong_review",
    title: "Review Salah",
    description:
      "Fokus mengulang soal-soal yang sebelumnya pernah dijawab salah hingga benar-benar dikuasai.",
    badge: "Fokus Perbaikan",
    icon: RotateCcw,
  },
];

export function PracticeLauncher({
  questions,
  wrongQuestionIds,
  lastScore,
  practiceHistory,
  onStartSession,
}: PracticeLauncherProps) {
  const [course, setCourse] = React.useState<string>("ALL");
  const [type, setType] = React.useState<string>("ALL");
  const [difficulty, setDifficulty] = React.useState<string>("ALL");
  const [mode, setMode] = React.useState<PracticeMode>("relaxed");
  const [countMode, setCountMode] = React.useState<"preset" | "ALL">("preset");
  const [customCount, setCustomCount] = React.useState<number>(10);
  const [questionsPerMinute, setQuestionsPerMinute] = React.useState<number>(1);
  const [shuffle, setShuffle] = React.useState<boolean>(true);

  const wrongSet = React.useMemo(
    () => new Set(wrongQuestionIds),
    [wrongQuestionIds]
  );

  const matchingQuestions = React.useMemo(() => {
    return questions.filter((q) => {
      if (mode === "wrong_review" && !wrongSet.has(q.id)) return false;
      if (course !== "ALL" && q.course !== course) return false;
      if (type !== "ALL" && q.type !== type) return false;
      if (difficulty !== "ALL" && q.difficulty !== difficulty) return false;
      return true;
    });
  }, [questions, wrongSet, mode, course, type, difficulty]);

  const effectiveCount = React.useMemo(() => {
    if (matchingQuestions.length === 0) return 0;
    if (countMode === "ALL") return matchingQuestions.length;
    const safeCustom = Number.isFinite(customCount) ? Math.max(1, Math.floor(customCount)) : 1;
    return Math.min(safeCustom, matchingQuestions.length);
  }, [countMode, customCount, matchingQuestions.length]);

  const safeQpm = React.useMemo(() => {
    if (!Number.isFinite(questionsPerMinute) || questionsPerMinute <= 0) return 1;
    return Math.min(5, Math.max(0.2, questionsPerMinute));
  }, [questionsPerMinute]);

  const estimatedTotalSeconds = React.useMemo(() => {
    if (effectiveCount === 0) return 0;
    return Math.max(30, Math.round((effectiveCount / safeQpm) * 60));
  }, [effectiveCount, safeQpm]);

  const courseStats = React.useMemo(() => {
    return COURSES.map((courseName) => {
      const courseItems = questions.filter((q) => q.course === courseName);
      return {
        name: courseName,
        total: courseItems.length,
        quiz: courseItems.filter((q) => q.type === "Quiz").length,
        uts: courseItems.filter((q) => q.type === "UTS").length,
        uas: courseItems.filter((q) => q.type === "UAS").length,
        meta: COURSE_METADATA[courseName],
      };
    });
  }, [questions]);

  const handleLaunch = () => {
    if (effectiveCount === 0) return;
    const labelParts = [
      course === "ALL" ? "Semua Mata Kuliah" : course,
      type === "ALL" ? "Semua Tipe" : type,
      ...(difficulty !== "ALL" ? [difficulty] : []),
    ];
    onStartSession({
      course,
      type,
      difficulty,
      mode,
      count: countMode === "ALL" ? "ALL" : effectiveCount,
      questionsPerMinute: safeQpm,
      shuffle,
      label: labelParts.join(" · "),
    });
  };

  return (
    <div className="space-y-8">
      {/* Intro Header */}
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F3F4F6] sm:text-3xl">
            Mulai Latihan Mandiri
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF] leading-relaxed">
            Persiapkan Quiz, UTS, dan UAS mata kuliah inti Computer Science BINUS secara terstruktur.
          </p>
        </div>
        <Badge variant="emerald" className="self-start sm:self-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          Siap Digunakan
        </Badge>
      </section>

      {/* 4 Kartu Statistik Ringkas */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 transition-colors hover:bg-[#181B20]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF]">
              Total Bank Soal
            </span>
            <BookOpen className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#F3F4F6]">
            {questions.length}
          </div>
          <p className="mt-1 text-xs text-[#5C6470]">
            Soal Quiz, UTS, dan UAS tersedia
          </p>
        </div>

        <div className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 transition-colors hover:bg-[#181B20]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF]">
              Jumlah Mata Kuliah
            </span>
            <Layers className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#F3F4F6]">
            {COURSES.length}
          </div>
          <p className="mt-1 text-xs text-[#5C6470]">
            Kurikulum inti CS semester awal
          </p>
        </div>

        <div className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 transition-colors hover:bg-[#181B20]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF]">
              Soal Perlu Diulang
            </span>
            <AlertCircle
              className={cn(
                "h-4 w-4",
                wrongQuestionIds.length > 0 ? "text-[#F59E0B]" : "text-[#5C6470]"
              )}
            />
          </div>
          <div
            className={cn(
              "mt-3 font-mono text-3xl font-bold tabular-nums",
              wrongQuestionIds.length > 0 ? "text-[#F59E0B]" : "text-[#F3F4F6]"
            )}
          >
            {wrongQuestionIds.length}
          </div>
          <p className="mt-1 text-xs text-[#5C6470]">
            {wrongQuestionIds.length > 0
              ? "Gunakan mode Review Salah untuk latihan"
              : "Belum ada catatan jawaban salah"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 transition-colors hover:bg-[#181B20]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF]">
              Skor Terakhir
            </span>
            <Award className="h-4 w-4 text-[#10B981]" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold tabular-nums text-[#F3F4F6]">
            {lastScore ? `${lastScore.scorePercent}%` : "—"}
          </div>
          <p className="mt-1 truncate text-xs text-[#5C6470]">
            {lastScore
              ? `${lastScore.correct}/${lastScore.total} benar · ${lastScore.label}`
              : "Selesaikan satu sesi untuk melihat skor"}
          </p>
        </div>
      </section>

      {/* Diagram Progres Harian / Mingguan / Bulanan */}
      <ProgressChart history={practiceHistory} />

      {/* Panel Atur Sesi Latihan */}
      <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-6">
        <div className="flex flex-col gap-1 border-b border-[#22262E] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F3F4F6]">
              Atur Sesi Latihan
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              Sesuaikan mata kuliah, tipe evaluasi, dan mode latihan sesuai target belajarmu.
            </p>
          </div>
          <Badge variant="muted" className="self-start sm:self-auto font-mono tabular-nums">
            {matchingQuestions.length} soal cocok
          </Badge>
        </div>

        <div className="mt-6 space-y-6">
          {/* Dropdown Mata Kuliah, Fokus Evaluasi, & Tingkat Kesulitan */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#9CA3AF]">
                Mata Kuliah
              </label>
              <Select value={course} onValueChange={setCourse}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Mata Kuliah" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Mata Kuliah (5)</SelectItem>
                  {COURSES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[#9CA3AF]">
                Fokus Evaluasi
              </label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Fokus Evaluasi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Tipe (Quiz, UTS, UAS)</SelectItem>
                  {EXAM_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[#9CA3AF]">
                Tingkat Kesulitan (Difficulty)
              </label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih Tingkat Kesulitan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Level (Easy–Hard)</SelectItem>
                  {QUESTION_DIFFICULTIES.map((diff) => (
                    <SelectItem key={diff} value={diff}>
                      {DIFFICULTY_LABELS[diff]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* 3 Kartu Mode Latihan */}
          <div className="space-y-2.5">
            <label className="text-xs font-medium text-[#9CA3AF]">
              Mode Latihan
            </label>
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {MODE_CARDS.map((card) => {
                const Icon = card.icon;
                const isSelected = mode === card.id;
                const isWrongEmpty =
                  card.id === "wrong_review" && wrongQuestionIds.length === 0;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setMode(card.id)}
                    className={cn(
                      "flex flex-col items-start rounded-2xl border p-4 text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-[#10B981] bg-[#10B981]/8"
                        : "border-[#22262E] bg-[#090A0C] hover:bg-[#181B20]"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl border",
                          isSelected
                            ? "border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]"
                            : "border-[#22262E] bg-[#111317] text-[#9CA3AF]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <Badge
                        variant={
                          card.id === "wrong_review" && wrongQuestionIds.length > 0
                            ? "warning"
                            : isSelected
                            ? "emerald"
                            : "muted"
                        }
                      >
                        {card.id === "wrong_review"
                          ? `${wrongQuestionIds.length} Soal`
                          : card.id === "exam"
                          ? `${safeQpm} soal/mnt`
                          : card.badge}
                      </Badge>
                    </div>
                    <div className="mt-3 text-sm font-semibold text-[#F3F4F6]">
                      {card.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                      {card.description}
                    </p>
                    {isWrongEmpty && isSelected && (
                      <p className="mt-2 text-xs text-[#F59E0B]">
                        Belum ada soal salah tercatat di sesi ini.
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Jumlah Soal, Kecepatan (Soal/Menit), Acak Urutan, & Tombol Mulai */}
          <div className="space-y-4 rounded-2xl border border-[#22262E] bg-[#090A0C] p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Pengaturan Jumlah Soal */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#9CA3AF]">
                    Jumlah Soal
                  </span>
                  <span className="font-mono text-[11px] text-[#5C6470] tabular-nums">
                    Tersedia: {matchingQuestions.length} soal
                  </span>
                </div>
                <div className="flex flex-row flex-nowrap items-center gap-2">
                  <div className="inline-flex shrink-0 rounded-xl border border-[#22262E] bg-[#111317] p-1">
                    {([5, 10, 15] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setCountMode("preset");
                          setCustomCount(preset);
                        }}
                        className={cn(
                          "whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer font-mono tabular-nums",
                          countMode === "preset" && customCount === preset
                            ? "bg-[#181B20] text-[#F3F4F6] border border-[#2C3340]"
                            : "text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent"
                        )}
                      >
                        {preset}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCountMode("ALL")}
                      className={cn(
                        "whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                        countMode === "ALL"
                          ? "bg-[#181B20] text-[#F3F4F6] border border-[#2C3340]"
                          : "text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent"
                      )}
                    >
                      Semua
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-xl border border-[#22262E] bg-[#111317] px-2.5 h-9">
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, matchingQuestions.length)}
                      value={countMode === "ALL" ? matchingQuestions.length : customCount}
                      onChange={(e) => {
                        const val = Number.parseInt(e.target.value, 10);
                        setCountMode("preset");
                        setCustomCount(Number.isNaN(val) ? 1 : Math.max(1, val));
                      }}
                      aria-label="Jumlah soal kustom"
                      className="w-12 bg-transparent text-center font-mono text-xs font-semibold tabular-nums text-[#F3F4F6] focus:outline-none"
                    />
                    <span className="text-[11px] text-[#5C6470]">soal</span>
                  </div>
                </div>
              </div>

              {/* Pengaturan Kecepatan (Soal per Menit) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#9CA3AF]">
                    Kecepatan Timer (Soal / Menit)
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[11px] tabular-nums",
                      mode === "exam" ? "text-[#10B981]" : "text-[#5C6470]"
                    )}
                  >
                    {mode === "exam"
                      ? `Total Waktu: ${formatDuration(estimatedTotalSeconds)}`
                      : `Aktif di Simulasi Ujian (${formatDuration(estimatedTotalSeconds)})`}
                  </span>
                </div>
                <div className="flex flex-row flex-nowrap items-center gap-2">
                  <div className="inline-flex shrink-0 rounded-xl border border-[#22262E] bg-[#111317] p-1">
                    {([0.5, 1, 1.5, 2] as const).map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setQuestionsPerMinute(rate)}
                        className={cn(
                          "whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer font-mono tabular-nums",
                          safeQpm === rate
                            ? "bg-[#181B20] text-[#F3F4F6] border border-[#2C3340]"
                            : "text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent"
                        )}
                      >
                        {rate}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 rounded-xl border border-[#22262E] bg-[#111317] px-2.5 h-9">
                    <input
                      type="number"
                      step="0.1"
                      min={0.2}
                      max={5}
                      value={questionsPerMinute}
                      onChange={(e) => {
                        const val = Number.parseFloat(e.target.value);
                        setQuestionsPerMinute(Number.isNaN(val) ? 1 : val);
                      }}
                      aria-label="Kecepatan soal per menit"
                      className="w-12 bg-transparent text-center font-mono text-xs font-semibold tabular-nums text-[#F3F4F6] focus:outline-none"
                    />
                    <span className="whitespace-nowrap text-[11px] text-[#5C6470]">
                      soal/mnt
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-[#22262E] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <Switch checked={shuffle} onCheckedChange={setShuffle} />
                <span className="text-sm text-[#F3F4F6]">
                  Acak urutan soal
                </span>
              </label>

              <Button
                size="lg"
                disabled={effectiveCount === 0}
                onClick={handleLaunch}
                className="w-full sm:w-auto"
              >
                <Play className="h-4 w-4 fill-current" />
                {effectiveCount > 0
                  ? mode === "exam"
                    ? `Mulai Ujian (${effectiveCount} Soal · ${formatDuration(estimatedTotalSeconds)})`
                    : `Mulai Latihan (${effectiveCount} Soal)`
                  : "Tidak Ada Soal Cocok"}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Pintasan Paket Soal Populer (5 Mata Kuliah) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F3F4F6]">
              Pintasan Paket Soal Populer
            </h2>
            <p className="text-sm text-[#9CA3AF]">
              Langsung mulai latihan 1 klik untuk setiap mata kuliah wajib BINUS.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courseStats.map((item) => (
            <div
              key={item.name}
              className="group flex flex-col justify-between rounded-2xl border border-[#22262E] bg-[#111317] p-5 transition-colors hover:bg-[#181B20]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="muted" className="font-mono text-[11px]">
                    {item.meta.code}
                  </Badge>
                  <Badge variant="emerald" className="font-mono tabular-nums">
                    {item.total} Soal
                  </Badge>
                </div>

                <h3 className="mt-3 text-base font-semibold text-[#F3F4F6]">
                  {item.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9CA3AF]">
                  {item.meta.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2.5 py-0.5 text-[11px] text-[#9CA3AF]">
                    Quiz: {item.quiz}
                  </span>
                  <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2.5 py-0.5 text-[11px] text-[#9CA3AF]">
                    UTS: {item.uts}
                  </span>
                  <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2.5 py-0.5 text-[11px] text-[#9CA3AF]">
                    UAS: {item.uas}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#22262E] pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={item.total === 0}
                  onClick={() =>
                    onStartSession({
                      course: item.name,
                      type: "ALL",
                      difficulty: "ALL",
                      mode: "relaxed",
                      count: "ALL",
                      questionsPerMinute: safeQpm,
                      shuffle: true,
                      label: `${item.name} · Mode Santai`,
                    })
                  }
                  className="flex-1 justify-between"
                >
                  <span>Latihan Santai</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#10B981]" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={item.total === 0}
                  onClick={() =>
                    onStartSession({
                      course: item.name,
                      type: "ALL",
                      difficulty: "ALL",
                      mode: "exam",
                      count: "ALL",
                      questionsPerMinute: safeQpm,
                      shuffle: true,
                      label: `${item.name} · Simulasi Ujian`,
                    })
                  }
                >
                  <Clock className="h-3.5 w-3.5 text-[#9CA3AF]" />
                  <span>Ujian</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
