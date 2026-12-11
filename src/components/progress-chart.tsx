"use client";

import * as React from "react";
import {
  BarChart3,
  Calendar,
  Eye,
  Flame,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { PracticeHistoryEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

type Timeframe = "daily" | "weekly" | "monthly";
type MetricView = "questions" | "score";

interface ChartBucket {
  key: string;
  label: string;
  detailLabel: string;
  sessions: number;
  totalQuestions: number;
  correctQuestions: number;
  wrongQuestions: number;
  avgScore: number | null;
}

const DAY_NAMES_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_NAMES_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];
const MONTH_NAMES_FULL_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfIsoWeek(date: Date): Date {
  const d = startOfLocalDay(date);
  const day = d.getDay(); // 0=Min, 1=Sen, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTH_NAMES_SHORT_ID[date.getMonth()]}`;
}

function computeDailyStreak(entries: PracticeHistoryEntry[]): number {
  if (entries.length === 0) return 0;
  const practicedDays = new Set(
    entries.map((e) => toDayKey(new Date(e.completedAt)))
  );
  const today = startOfLocalDay(new Date());
  const cursor = new Date(today);

  // Jika hari ini belum latihan, cek mulai dari kemarin agar streak tidak langsung putus
  if (!practicedDays.has(toDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!practicedDays.has(toDayKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (practicedDays.has(toDayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function buildBuckets(
  entries: PracticeHistoryEntry[],
  timeframe: Timeframe
): ChartBucket[] {
  const now = new Date();
  const buckets: ChartBucket[] = [];
  const bucketMap = new Map<string, ChartBucket>();

  if (timeframe === "daily") {
    const today = startOfLocalDay(now);
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = toDayKey(d);
      const label = offset === 0 ? "Hari ini" : DAY_NAMES_ID[d.getDay()];
      const detailLabel = `${DAY_NAMES_ID[d.getDay()]}, ${formatShortDate(d)}`;
      const bucket: ChartBucket = {
        key,
        label,
        detailLabel,
        sessions: 0,
        totalQuestions: 0,
        correctQuestions: 0,
        wrongQuestions: 0,
        avgScore: null,
      };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
    }

    for (const entry of entries) {
      const key = toDayKey(new Date(entry.completedAt));
      const b = bucketMap.get(key);
      if (!b) continue;
      b.sessions += 1;
      b.totalQuestions += entry.total;
      b.correctQuestions += entry.correct;
      b.wrongQuestions += Math.max(0, entry.total - entry.correct);
    }
  } else if (timeframe === "weekly") {
    const currentWeekStart = startOfIsoWeek(now);
    for (let offset = 7; offset >= 0; offset--) {
      const weekStart = new Date(currentWeekStart);
      weekStart.setDate(currentWeekStart.getDate() - offset * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      const key = toDayKey(weekStart);
      const label =
        offset === 0
          ? "Mg ini"
          : `${weekStart.getDate()} ${MONTH_NAMES_SHORT_ID[weekStart.getMonth()]}`;
      const detailLabel = `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`;
      const bucket: ChartBucket = {
        key,
        label,
        detailLabel,
        sessions: 0,
        totalQuestions: 0,
        correctQuestions: 0,
        wrongQuestions: 0,
        avgScore: null,
      };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
    }

    for (const entry of entries) {
      const wStart = startOfIsoWeek(new Date(entry.completedAt));
      const key = toDayKey(wStart);
      const b = bucketMap.get(key);
      if (!b) continue;
      b.sessions += 1;
      b.totalQuestions += entry.total;
      b.correctQuestions += entry.correct;
      b.wrongQuestions += Math.max(0, entry.total - entry.correct);
    }
  } else {
    // Bulanan: 6 bulan terakhir
    for (let offset = 5; offset >= 0; offset--) {
      const mDate = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${mDate.getFullYear()}-${String(mDate.getMonth() + 1).padStart(2, "0")}`;
      const label = MONTH_NAMES_SHORT_ID[mDate.getMonth()];
      const detailLabel = `${MONTH_NAMES_FULL_ID[mDate.getMonth()]} ${mDate.getFullYear()}`;
      const bucket: ChartBucket = {
        key,
        label,
        detailLabel,
        sessions: 0,
        totalQuestions: 0,
        correctQuestions: 0,
        wrongQuestions: 0,
        avgScore: null,
      };
      buckets.push(bucket);
      bucketMap.set(key, bucket);
    }

    for (const entry of entries) {
      const d = new Date(entry.completedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const b = bucketMap.get(key);
      if (!b) continue;
      b.sessions += 1;
      b.totalQuestions += entry.total;
      b.correctQuestions += entry.correct;
      b.wrongQuestions += Math.max(0, entry.total - entry.correct);
    }
  }

  for (const b of buckets) {
    if (b.totalQuestions > 0) {
      b.avgScore = Math.round((b.correctQuestions / b.totalQuestions) * 100);
    }
  }

  return buckets;
}

function buildSamplePreviewHistory(): PracticeHistoryEntry[] {
  const now = new Date();
  const sampleSpecs: Array<{ daysAgo: number; total: number; correct: number }> =
    [
      { daysAgo: 0, total: 10, correct: 9 },
      { daysAgo: 1, total: 8, correct: 7 },
      { daysAgo: 2, total: 10, correct: 8 },
      { daysAgo: 4, total: 5, correct: 3 },
      { daysAgo: 5, total: 10, correct: 7 },
      { daysAgo: 10, total: 12, correct: 9 },
      { daysAgo: 17, total: 10, correct: 7 },
      { daysAgo: 24, total: 8, correct: 5 },
      { daysAgo: 35, total: 15, correct: 11 },
      { daysAgo: 62, total: 12, correct: 8 },
      { daysAgo: 95, total: 10, correct: 6 },
      { daysAgo: 125, total: 8, correct: 5 },
    ];

  return sampleSpecs.map((spec, idx) => {
    const d = new Date(now);
    d.setDate(now.getDate() - spec.daysAgo);
    return {
      id: `preview-${idx}`,
      label: "Contoh Sesi Latihan",
      mode: idx % 2 === 0 ? "exam" : "relaxed",
      total: spec.total,
      correct: spec.correct,
      scorePercent: Math.round((spec.correct / spec.total) * 100),
      durationSeconds: spec.total * 42,
      completedAt: d.toISOString(),
    };
  });
}

interface ProgressChartProps {
  history: PracticeHistoryEntry[];
}

export function ProgressChart({ history }: ProgressChartProps) {
  const [timeframe, setTimeframe] = React.useState<Timeframe>("daily");
  const [metric, setMetric] = React.useState<MetricView>("questions");
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);
  const [previewSample, setPreviewSample] = React.useState(false);

  const isUsingPreview = history.length === 0 && previewSample;
  const activeHistory = React.useMemo(
    () => (isUsingPreview ? buildSamplePreviewHistory() : history),
    [history, isUsingPreview]
  );

  const buckets = React.useMemo(
    () => buildBuckets(activeHistory, timeframe),
    [activeHistory, timeframe]
  );

  const streak = React.useMemo(
    () => computeDailyStreak(activeHistory),
    [activeHistory]
  );

  const periodStats = React.useMemo(() => {
    const totalQuestions = buckets.reduce((acc, b) => acc + b.totalQuestions, 0);
    const totalCorrect = buckets.reduce((acc, b) => acc + b.correctQuestions, 0);
    const totalSessions = buckets.reduce((acc, b) => acc + b.sessions, 0);
    const avgScore =
      totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : null;
    return { totalQuestions, totalCorrect, totalSessions, avgScore };
  }, [buckets]);

  const maxQuestions = React.useMemo(() => {
    const maxVal = Math.max(...buckets.map((b) => b.totalQuestions), 0);
    if (maxVal <= 5) return 5;
    if (maxVal <= 10) return 10;
    return Math.ceil(maxVal / 5) * 5;
  }, [buckets]);

  const activeHover =
    hoveredIdx !== null ? buckets[hoveredIdx] ?? null : null;

  // Dimensi SVG untuk diagram Skor (%)
  const svgW = 640;
  const svgH = 200;
  const padL = 36;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const scorePoints = buckets.map((b, idx) => {
    const x =
      buckets.length > 1
        ? padL + (idx / (buckets.length - 1)) * plotW
        : padL + plotW / 2;
    const y =
      b.avgScore !== null
        ? padT + plotH - (b.avgScore / 100) * plotH
        : null;
    return { x, y, bucket: b, idx };
  });

  const validScorePoints = scorePoints.filter(
    (p): p is { x: number; y: number; bucket: ChartBucket; idx: number } =>
      p.y !== null
  );

  const linePath = validScorePoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    validScorePoints.length >= 2
      ? `${linePath} L ${validScorePoints[validScorePoints.length - 1].x.toFixed(
          1
        )} ${(padT + plotH).toFixed(1)} L ${validScorePoints[0].x.toFixed(1)} ${(
          padT + plotH
        ).toFixed(1)} Z`
      : "";

  const target75Y = padT + plotH - 0.75 * plotH;

  return (
    <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 sm:p-6 space-y-5">
      {/* Header & Kontrol Periode */}
      <div className="flex flex-col gap-3.5 border-b border-[#22262E] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-[#F3F4F6]">
              Progres Latihan Soal
            </h2>
            {isUsingPreview && (
              <Badge variant="warning">Mode Pratinjau Contoh</Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#9CA3AF]">
            Pantau konsistensi jumlah soal dan perkembangan akurasi secara harian, mingguan, hingga bulanan.
          </p>
        </div>

        <div className="flex flex-row flex-nowrap items-center gap-2 shrink-0 overflow-x-auto">
          {/* Switcher Harian / Mingguan / Bulanan */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-[#22262E] bg-[#090A0C] p-1">
            {(
              [
                { id: "daily", label: "Harian" },
                { id: "weekly", label: "Mingguan" },
                { id: "monthly", label: "Bulanan" },
              ] as const
            ).map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  setTimeframe(tf.id);
                  setHoveredIdx(null);
                }}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  timeframe === tf.id
                    ? "bg-[#181B20] text-[#F3F4F6] border border-[#2C3340]"
                    : "text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent"
                )}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {/* Switcher Metrik Jumlah Soal / Skor (%) */}
          <div className="inline-flex shrink-0 items-center rounded-xl border border-[#22262E] bg-[#090A0C] p-1">
            <button
              type="button"
              onClick={() => setMetric("questions")}
              className={cn(
                "inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                metric === "questions"
                  ? "bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/35"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent"
              )}
            >
              <BarChart3 className="h-3.5 w-3.5 shrink-0" />
              <span>Jumlah Soal</span>
            </button>
            <button
              type="button"
              onClick={() => setMetric("score")}
              className={cn(
                "inline-flex whitespace-nowrap items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                metric === "score"
                  ? "bg-[#10B981]/15 text-[#34D399] border border-[#10B981]/35"
                  : "text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent"
              )}
            >
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              <span>Skor (%)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan KPI Periode */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 py-3">
          <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
            <span>Streak Harian</span>
            <Flame
              className={cn(
                "h-3.5 w-3.5",
                streak > 0 ? "text-[#F59E0B]" : "text-[#5C6470]"
              )}
            />
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F3F4F6]">
            {streak} Hari
          </div>
        </div>

        <div className="rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 py-3">
          <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
            <span>Soal Dikerjakan</span>
            <Calendar className="h-3.5 w-3.5 text-[#10B981]" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F3F4F6]">
            {periodStats.totalQuestions}
          </div>
        </div>

        <div className="rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 py-3">
          <div className="text-[11px] text-[#9CA3AF]">Rata-rata Skor</div>
          <div
            className={cn(
              "mt-1 font-mono text-lg font-bold tabular-nums",
              periodStats.avgScore === null
                ? "text-[#5C6470]"
                : periodStats.avgScore >= 75
                ? "text-[#10B981]"
                : periodStats.avgScore >= 50
                ? "text-[#F59E0B]"
                : "text-[#EF4444]"
            )}
          >
            {periodStats.avgScore !== null ? `${periodStats.avgScore}%` : "—"}
          </div>
        </div>

        <div className="rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 py-3">
          <div className="text-[11px] text-[#9CA3AF]">Sesi Selesai</div>
          <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F3F4F6]">
            {periodStats.totalSessions}
          </div>
        </div>
      </div>

      {/* Area Diagram */}
      <div className="relative rounded-2xl border border-[#22262E] bg-[#090A0C] p-4 sm:p-5">
        {/* Bar Detail Hover / Legend */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          {activeHover ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-semibold text-[#F3F4F6]">
                {activeHover.detailLabel}
              </span>
              <span className="text-[#5C6470]">·</span>
              <span className="font-mono tabular-nums text-[#34D399]">
                {activeHover.correctQuestions} benar
              </span>
              <span className="font-mono tabular-nums text-[#F87171]">
                {activeHover.wrongQuestions} salah
              </span>
              <span className="text-[#5C6470]">·</span>
              <span className="font-mono tabular-nums text-[#F3F4F6]">
                Skor:{" "}
                {activeHover.avgScore !== null ? `${activeHover.avgScore}%` : "—"}
              </span>
              <span className="text-[#9CA3AF]">
                ({activeHover.sessions} sesi)
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 text-[#9CA3AF]">
              {metric === "questions" ? (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#10B981]" />
                    Jawaban Benar
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#EF4444]/70" />
                    Perlu Diulang
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                    Rata-rata Skor (%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3.5 border-t border-dashed border-[#F59E0B]" />
                    Target 75%
                  </span>
                </>
              )}
            </div>
          )}

          {history.length === 0 && (
            <button
              type="button"
              onClick={() => setPreviewSample((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#22262E] bg-[#111317] px-2.5 py-1 text-[11px] font-medium text-[#9CA3AF] transition-colors hover:bg-[#181B20] hover:text-[#F3F4F6] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#10B981]" />
              {previewSample ? "Tutup Contoh" : "Lihat Contoh Diagram"}
            </button>
          )}
        </div>

        {/* Diagram 1: Bar Chart Stacked (Jumlah Soal) */}
        {metric === "questions" ? (
          <div className="relative pt-2">
            {/* Gridlines Horizontal */}
            <div className="relative h-48 flex flex-col justify-between">
              {[1, 0.5, 0].map((ratio, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <span className="w-7 text-right font-mono text-[10px] tabular-nums text-[#5C6470]">
                    {Math.round(maxQuestions * ratio)}
                  </span>
                  <div className="flex-1 border-t border-dashed border-[#22262E]" />
                </div>
              ))}

              {/* Bars Overlay */}
              <div className="absolute inset-0 left-10 flex items-end justify-between gap-2 sm:gap-3 pt-1 pb-0.5">
                {buckets.map((bucket, idx) => {
                  const totalPct =
                    maxQuestions > 0
                      ? Math.min(100, (bucket.totalQuestions / maxQuestions) * 100)
                      : 0;
                  const correctShare =
                    bucket.totalQuestions > 0
                      ? (bucket.correctQuestions / bucket.totalQuestions) * 100
                      : 0;
                  const wrongShare = 100 - correctShare;
                  const isHovered = hoveredIdx === idx;

                  return (
                    <div
                      key={bucket.key}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="group flex h-full flex-1 flex-col items-center justify-end cursor-pointer"
                    >
                      <span
                        className={cn(
                          "mb-1 font-mono text-[10px] tabular-nums transition-colors",
                          bucket.totalQuestions > 0
                            ? isHovered
                              ? "text-[#F3F4F6] font-semibold"
                              : "text-[#9CA3AF]"
                            : "text-transparent"
                        )}
                      >
                        {bucket.totalQuestions}
                      </span>

                      <div className="relative flex w-full max-w-[44px] flex-1 items-end">
                        <div
                          style={{
                            height:
                              bucket.totalQuestions > 0
                                ? `${Math.max(8, totalPct)}%`
                                : "4px",
                          }}
                          className={cn(
                            "flex w-full flex-col justify-end overflow-hidden rounded-t-lg transition-all duration-200",
                            bucket.totalQuestions === 0
                              ? "bg-[#181B20]"
                              : isHovered
                              ? "ring-1 ring-[#F3F4F6]/60"
                              : ""
                          )}
                        >
                          {bucket.totalQuestions > 0 && (
                            <>
                              {bucket.wrongQuestions > 0 && (
                                <div
                                  style={{ height: `${wrongShare}%` }}
                                  className="w-full bg-[#EF4444]/70"
                                />
                              )}
                              {bucket.correctQuestions > 0 && (
                                <div
                                  style={{ height: `${correctShare}%` }}
                                  className="w-full bg-[#10B981]"
                                />
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Label Sumbu X */}
            <div className="mt-2.5 flex items-center justify-between gap-2 pl-10 sm:gap-3">
              {buckets.map((bucket, idx) => (
                <div
                  key={bucket.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={cn(
                    "flex-1 truncate text-center font-mono text-[11px] transition-colors cursor-pointer",
                    hoveredIdx === idx
                      ? "text-[#F3F4F6] font-semibold"
                      : "text-[#9CA3AF]"
                  )}
                >
                  {bucket.label}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Diagram 2: Line & Area Chart (Rata-rata Skor %) */
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-52 w-full min-w-[460px] select-none"
              role="img"
              aria-label="Diagram tren rata-rata skor latihan"
            >
              {/* Gridlines 0%, 50%, 100% */}
              {[0, 50, 100].map((val) => {
                const y = padT + plotH - (val / 100) * plotH;
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      x2={svgW - padR}
                      y1={y}
                      y2={y}
                      stroke="#22262E"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="#5C6470"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* Garis Target 75% */}
              <line
                x1={padL}
                x2={svgW - padR}
                y1={target75Y}
                y2={target75Y}
                stroke="#F59E0B"
                strokeOpacity="0.55"
                strokeDasharray="5 4"
                strokeWidth="1"
              />

              {/* Area subtle fill di bawah garis */}
              {areaPath && (
                <path d={areaPath} fill="#10B981" fillOpacity="0.1" />
              )}

              {/* Garis tren skor */}
              {validScorePoints.length >= 2 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Titik data & label sumbu X */}
              {scorePoints.map((pt) => {
                const isHovered = hoveredIdx === pt.idx;
                return (
                  <g
                    key={pt.bucket.key}
                    onMouseEnter={() => setHoveredIdx(pt.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    {/* Area hit hover vertikal */}
                    <rect
                      x={pt.x - 24}
                      y={padT}
                      width={48}
                      height={plotH + padB}
                      fill="transparent"
                    />

                    {isHovered && (
                      <line
                        x1={pt.x}
                        x2={pt.x}
                        y1={padT}
                        y2={padT + plotH}
                        stroke="#2A303B"
                        strokeWidth="1"
                      />
                    )}

                    {pt.y !== null && (
                      <>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 5.5 : 4}
                          fill="#090A0C"
                          stroke="#10B981"
                          strokeWidth="2.5"
                        />
                        <text
                          x={pt.x}
                          y={pt.y - 9}
                          textAnchor="middle"
                          fill={isHovered ? "#F3F4F6" : "#34D399"}
                          fontSize="10"
                          fontWeight="600"
                          fontFamily="var(--font-jetbrains-mono), monospace"
                        >
                          {pt.bucket.avgScore}%
                        </text>
                      </>
                    )}

                    <text
                      x={pt.x}
                      y={svgH - 6}
                      textAnchor="middle"
                      fill={isHovered ? "#F3F4F6" : "#9CA3AF"}
                      fontSize="10.5"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {pt.bucket.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {/* Pesan lembut bila riwayat masih kosong */}
        {history.length === 0 && !previewSample && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22262E] bg-[#111317] px-3.5 py-2.5 text-xs text-[#9CA3AF]">
            <span>
              Belum ada riwayat sesi tercatat. Selesaikan 1 sesi latihan untuk mulai mengisi grafik progresmu secara otomatis.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
