"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { Monaco } from "@monaco-editor/react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  FileText,
  Info,
  KeyRound,
  Lightbulb,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CP_DIFFICULTIES } from "@/lib/constants";
import type { GenerateCPProblemResponse } from "@/lib/cp-generator";
import type { CPProblemDTO, CPTestCase, JudgeResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] items-center justify-center bg-[#0B0D10] text-xs text-[#9CA3AF]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#10B981]" />
      Memuat editor bahasa C...
    </div>
  ),
});

interface CPArenaProps {
  problems: CPProblemDTO[];
  solvedProblemIds: string[];
  sessionKey: string;
  onProblemCreated: (problem: CPProblemDTO) => void;
  onProblemSolved: (problemId: string) => void;
}

const DEFAULT_CUSTOM_STARTER = `#include <stdio.h>

int main() {
    // Tulis solusi bahasa C di sini
    return 0;
}
`;

export function CPArena({
  problems,
  solvedProblemIds,
  sessionKey,
  onProblemCreated,
  onProblemSolved,
}: CPArenaProps) {
  const [selectedId, setSelectedId] = React.useState<string>(
    problems[0]?.id ?? ""
  );
  const [codeByProblem, setCodeByProblem] = React.useState<
    Record<string, string>
  >({});
  const [customInput, setCustomInput] = React.useState<string>(() => {
    const first = problems[0];
    if (!first) return "";
    return (
      first.testCases.find((tc) => tc.isSample)?.input ??
      first.testCases[0]?.input ??
      ""
    );
  });
  const [isRunning, setIsRunning] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [judgeResult, setJudgeResult] = React.useState<JudgeResponse | null>(
    null
  );
  const [copiedSample, setCopiedSample] = React.useState<string | null>(null);

  // Modal Tambah Soal CP (Auto-Generate dari Berkas)
  const cpFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [modalStep, setModalStep] = React.useState<"upload" | "preview">("upload");
  const [cpFile, setCpFile] = React.useState<File | null>(null);
  const [cpDragging, setCpDragging] = React.useState(false);
  const [cpInstruction, setCpInstruction] = React.useState("");
  const [generatingCP, setGeneratingCP] = React.useState(false);
  const [genEngine, setGenEngine] = React.useState<"gemini" | "local-fallback" | null>(null);
  const [genNote, setGenNote] = React.useState<string | undefined>(undefined);
  const [genSourceName, setGenSourceName] = React.useState<string>("");

  const [creatingProblem, setCreatingProblem] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newDifficulty, setNewDifficulty] = React.useState<string>("Easy");
  const [newTopic, setNewTopic] = React.useState("Array & Looping");
  const [newDesc, setNewDesc] = React.useState("");
  const [newInputFmt, setNewInputFmt] = React.useState("");
  const [newOutputFmt, setNewOutputFmt] = React.useState("");
  const [newTestCases, setNewTestCases] = React.useState<CPTestCase[]>([
    { input: "", expectedOutput: "", isSample: true },
  ]);
  const [newStarter, setNewStarter] = React.useState(DEFAULT_CUSTOM_STARTER);
  const [newSolution, setNewSolution] = React.useState(DEFAULT_CUSTOM_STARTER);
  const [newHint, setNewHint] = React.useState("");

  const solvedSet = React.useMemo(
    () => new Set(solvedProblemIds),
    [solvedProblemIds]
  );

  const selectedProblem = React.useMemo(
    () => problems.find((p) => p.id === selectedId) ?? problems[0] ?? null,
    [problems, selectedId]
  );

  const sampleCase = React.useMemo(() => {
    if (!selectedProblem) return null;
    return (
      selectedProblem.testCases.find((tc) => tc.isSample) ??
      selectedProblem.testCases[0] ??
      null
    );
  }, [selectedProblem]);

  const handleSelectProblem = React.useCallback((problem: CPProblemDTO) => {
    setSelectedId(problem.id);
    const firstSample =
      problem.testCases.find((tc) => tc.isSample) ?? problem.testCases[0];
    setCustomInput(firstSample?.input ?? "");
    setJudgeResult(null);
  }, []);

  const currentCode = selectedProblem
    ? codeByProblem[selectedProblem.id] ?? selectedProblem.starter
    : "";

  const handleCodeChange = (value: string | undefined) => {
    if (!selectedProblem) return;
    setCodeByProblem((prev) => ({
      ...prev,
      [selectedProblem.id]: value ?? "",
    }));
  };

  const handleResetTemplate = () => {
    if (!selectedProblem) return;
    setCodeByProblem((prev) => ({
      ...prev,
      [selectedProblem.id]: selectedProblem.starter,
    }));
    toast.info("Editor dikembalikan ke starter template.");
  };

  const handleEditorWillMount = (monaco: Monaco) => {
    monaco.editor.defineTheme("obsidian-emerald", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "5C6470", fontStyle: "italic" },
        { token: "keyword", foreground: "10B981", fontStyle: "bold" },
        { token: "string", foreground: "FBBF24" },
        { token: "number", foreground: "6EE7B7" },
        { token: "type", foreground: "34D399" },
        { token: "delimiter", foreground: "9CA3AF" },
      ],
      colors: {
        "editor.background": "#0B0D10",
        "editor.foreground": "#F3F4F6",
        "editor.lineHighlightBackground": "#14171D",
        "editorLineNumber.foreground": "#5C6470",
        "editorLineNumber.activeForeground": "#F3F4F6",
        "editorCursor.foreground": "#10B981",
        "editor.selectionBackground": "#10B98133",
        "editorIndentGuide.background": "#22262E",
        "editorIndentGuide.activeBackground": "#313744",
      },
    });
  };

  const handleCopyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSample(label);
      setTimeout(() => setCopiedSample(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleRunCustom = async () => {
    if (!selectedProblem) return;
    setIsRunning(true);
    try {
      const res = await fetch("/api/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: currentCode,
          stdin: customInput,
          problemId: selectedProblem.id,
          sessionKey,
        }),
      });
      const data: JudgeResponse & { error?: string } = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal menjalankan kode.");
        return;
      }
      setJudgeResult(data);
    } catch {
      toast.error("Gagal menghubungi layanan eksekusi kode.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitJudge = async () => {
    if (!selectedProblem) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: currentCode,
          problemId: selectedProblem.id,
          sessionKey,
        }),
      });
      const data: JudgeResponse & { error?: string } = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal menilai submission.");
        return;
      }
      setJudgeResult(data);
      if (data.verdict === "Accepted (AC)") {
        onProblemSolved(selectedProblem.id);
        toast.success(`Accepted (AC)! Semua ${data.totalCount} test case lulus.`);
      } else {
        toast.error(
          `${data.verdict} (${data.passedCount ?? 0}/${data.totalCount ?? 0} test case lulus).`
        );
      }
    } catch {
      toast.error("Gagal menghubungi Online Judge.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetAddCPModal = () => {
    setModalStep("upload");
    setCpFile(null);
    setCpInstruction("");
    setGenEngine(null);
    setGenNote(undefined);
    setGenSourceName("");
    setNewTitle("");
    setNewDifficulty("Easy");
    setNewTopic("Array & Looping");
    setNewDesc("");
    setNewInputFmt("");
    setNewOutputFmt("");
    setNewTestCases([{ input: "", expectedOutput: "", isSample: true }]);
    setNewStarter(DEFAULT_CUSTOM_STARTER);
    setNewSolution(DEFAULT_CUSTOM_STARTER);
    setNewHint("");
    if (cpFileInputRef.current) cpFileInputRef.current.value = "";
  };

  const handleGenerateCPFromFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpFile) {
      toast.error("Pilih file contoh soal CP terlebih dahulu (.pdf, .docx, .pptx, .txt, .md).");
      return;
    }

    setGeneratingCP(true);
    try {
      const formData = new FormData();
      formData.append("file", cpFile);
      if (cpInstruction.trim()) {
        formData.append("instruction", cpInstruction.trim());
      }

      const res = await fetch("/api/cp-problems/generate", {
        method: "POST",
        body: formData,
      });
      const data: GenerateCPProblemResponse & { error?: string } = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal men-generate soal CP dari berkas.");
        return;
      }

      const p = data.problem;
      setGenEngine(data.engine);
      setGenNote(data.note);
      setGenSourceName(data.sourceFileName);
      setNewTitle(p.title);
      setNewDifficulty(p.difficulty);
      setNewTopic(p.topic);
      setNewDesc(p.desc);
      setNewInputFmt(p.inputFmt);
      setNewOutputFmt(p.outputFmt);
      setNewTestCases(
        p.testCases.length > 0
          ? p.testCases
          : [{ input: "", expectedOutput: "", isSample: true }]
      );
      setNewStarter(p.starter);
      setNewSolution(p.solution);
      setNewHint(p.hint);
      setModalStep("preview");
      toast.success(
        `Soal "${p.title}" berhasil di-generate (${p.testCases.length} test cases)!`
      );
    } catch {
      toast.error("Terjadi kesalahan jaringan saat memproses berkas soal CP.");
    } finally {
      setGeneratingCP(false);
    }
  };

  const handleCreateCPProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCases = newTestCases.filter(
      (tc) => tc.input.trim().length > 0 || tc.expectedOutput.trim().length > 0
    );
    if (cleanedCases.length === 0) {
      toast.error("Minimal harus memiliki 1 test case.");
      return;
    }

    setCreatingProblem(true);
    try {
      const res = await fetch("/api/cp-problems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          difficulty: newDifficulty,
          topic: newTopic,
          desc: newDesc,
          inputFmt: newInputFmt,
          outputFmt: newOutputFmt,
          testCases: cleanedCases,
          starter: newStarter,
          solution: newSolution,
          hint: newHint,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(
          data.issues?.[0]?.message || data.error || "Gagal menambahkan soal CP."
        );
        return;
      }

      onProblemCreated(data.problem);
      handleSelectProblem(data.problem);
      toast.success(`Soal CP "${data.problem.title}" berhasil ditambahkan ke Arena CP.`);
      setAddModalOpen(false);
      resetAddCPModal();
    } catch {
      toast.error("Terjadi kesalahan jaringan saat menambah soal CP.");
    } finally {
      setCreatingProblem(false);
    }
  };

  const difficultyVariant = (diff: string) => {
    if (diff === "Easy") return "emerald" as const;
    if (diff === "Medium") return "warning" as const;
    return "destructive" as const;
  };

  return (
    <div className="space-y-5">
      {/* Bar Pemilih Soal CP */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#22262E] bg-[#111317] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {problems.map((problem, index) => {
            const isSelected = selectedProblem?.id === problem.id;
            const isSolved = solvedSet.has(problem.id);
            return (
              <button
                key={problem.id}
                type="button"
                onClick={() => handleSelectProblem(problem)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  isSelected
                    ? "border-[#10B981] bg-[#10B981]/14 text-[#F3F4F6]"
                    : "border-[#22262E] bg-[#090A0C] text-[#9CA3AF] hover:bg-[#181B20] hover:text-[#F3F4F6]"
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    isSolved ? "bg-[#10B981]" : "bg-[#313744]"
                  )}
                  title={isSolved ? "Sudah Accepted (AC)" : "Belum Accepted"}
                />
                <span className="font-mono text-[11px] text-[#5C6470]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{problem.title}</span>
              </button>
            );
          })}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setAddModalOpen(true)}
          className="shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5 text-[#10B981]" />
          Tambah Soal CP
        </Button>
      </section>

      {selectedProblem && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* KOLOM KIRI: Deskripsi Soal */}
          <section className="lg:col-span-5 space-y-5 rounded-2xl border border-[#22262E] bg-[#111317] p-5 sm:p-6">
            <div className="space-y-2.5 border-b border-[#22262E] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={difficultyVariant(selectedProblem.difficulty)}>
                  {selectedProblem.difficulty}
                </Badge>
                <Badge variant="default">{selectedProblem.topic}</Badge>
                {solvedSet.has(selectedProblem.id) && (
                  <Badge variant="emerald">
                    <CheckCircle2 className="h-3 w-3" />
                    Accepted (AC)
                  </Badge>
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#F3F4F6]">
                {selectedProblem.title}
              </h1>
            </div>

            {/* Cerita Soal */}
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[#9CA3AF]">
                Deskripsi Soal
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#F3F4F6]">
                {selectedProblem.desc}
              </p>
            </div>

            {/* Format Input & Output */}
            <div className="grid grid-cols-1 gap-3">
              <div className="rounded-xl border border-[#22262E] bg-[#090A0C] p-3.5">
                <div className="text-xs font-semibold text-[#F3F4F6]">
                  Format Input
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  {selectedProblem.inputFmt}
                </p>
              </div>
              <div className="rounded-xl border border-[#22262E] bg-[#090A0C] p-3.5">
                <div className="text-xs font-semibold text-[#F3F4F6]">
                  Format Output
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                  {selectedProblem.outputFmt}
                </p>
              </div>
            </div>

            {/* Sample Input & Sample Output */}
            {sampleCase && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#22262E] bg-[#090A0C] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#22262E] bg-[#14171D] px-3 py-1.5">
                    <span className="text-xs font-medium text-[#9CA3AF]">
                      Sample Input
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText("in", sampleCase.input)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      {copiedSample === "in" ? (
                        <Check className="h-3 w-3 text-[#10B981]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>Salin</span>
                    </button>
                  </div>
                  <pre className="p-3 font-mono text-xs leading-relaxed text-[#F3F4F6] whitespace-pre-wrap">
                    {sampleCase.input}
                  </pre>
                </div>

                <div className="rounded-xl border border-[#22262E] bg-[#090A0C] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#22262E] bg-[#14171D] px-3 py-1.5">
                    <span className="text-xs font-medium text-[#9CA3AF]">
                      Sample Output
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText("out", sampleCase.expectedOutput)
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
                    >
                      {copiedSample === "out" ? (
                        <Check className="h-3 w-3 text-[#10B981]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>Salin</span>
                    </button>
                  </div>
                  <pre className="p-3 font-mono text-xs leading-relaxed text-[#34D399] whitespace-pre-wrap">
                    {sampleCase.expectedOutput}
                  </pre>
                </div>
              </div>
            )}

            {/* Accordion Hint & Kunci Jawaban C */}
            <Accordion type="multiple" className="space-y-2.5">
              <AccordionItem value="hint">
                <AccordionTrigger>
                  <span className="inline-flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-[#F59E0B]" />
                    Lihat Hint Algoritma
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="text-xs leading-relaxed text-[#F3F4F6]">
                    {selectedProblem.hint}
                  </p>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="solution">
                <AccordionTrigger>
                  <span className="inline-flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#10B981]" />
                    Lihat Kunci Jawaban C
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3">
                  <CodeBlock
                    code={selectedProblem.solution}
                    label="Solusi Referensi (C GCC)"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      handleCodeChange(selectedProblem.solution);
                      toast.info("Solusi referensi dimuat ke editor.");
                    }}
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#10B981]" />
                    Muat ke Editor
                  </Button>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </section>

          {/* KOLOM KANAN: Monaco Editor, Custom Input & Panel Judge */}
          <section className="lg:col-span-7 space-y-4">
            <div className="overflow-hidden rounded-2xl border border-[#22262E] bg-[#111317]">
              {/* Toolbar Editor */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22262E] bg-[#111317] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[#10B981]" />
                  <span className="text-xs font-semibold text-[#F3F4F6]">
                    Editor Kode Bahasa C
                  </span>
                  <Badge variant="muted" className="font-mono text-[11px]">
                    GCC C11
                  </Badge>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetTemplate}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Template
                </Button>
              </div>

              {/* Monaco Editor */}
              <div className="border-b border-[#22262E] bg-[#0B0D10]">
                <MonacoEditor
                  height="390px"
                  defaultLanguage="c"
                  language="c"
                  theme="obsidian-emerald"
                  beforeMount={handleEditorWillMount}
                  value={currentCode}
                  onChange={handleCodeChange}
                  options={{
                    fontFamily:
                      "var(--font-jetbrains-mono), 'JetBrains Mono', monospace",
                    fontSize: 13.5,
                    lineHeight: 22,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    tabSize: 4,
                    padding: { top: 14, bottom: 14 },
                    roundedSelection: true,
                    renderLineHighlight: "line",
                  }}
                />
              </div>

              {/* Custom Input & Tombol Eksekusi */}
              <div className="p-4 space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#9CA3AF]">
                      Custom Input (stdin)
                    </label>
                    {sampleCase && (
                      <button
                        type="button"
                        onClick={() => setCustomInput(sampleCase.input)}
                        className="text-xs text-[#10B981] hover:underline cursor-pointer"
                      >
                        Isi Sample Input
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Masukkan custom input untuk pengujian cepat..."
                    className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-3 font-mono text-xs leading-relaxed text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <Button
                    variant="secondary"
                    disabled={isRunning || isSubmitting}
                    onClick={handleRunCustom}
                  >
                    {isRunning ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#10B981]" />
                    ) : (
                      <Play className="h-4 w-4 text-[#10B981]" />
                    )}
                    Run Sample / Custom
                  </Button>

                  <Button
                    disabled={isRunning || isSubmitting}
                    onClick={handleSubmitJudge}
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Submit &amp; Judge ({selectedProblem.testCases.length} Test
                    Cases)
                  </Button>
                </div>
              </div>
            </div>

            {/* Panel Hasil Output / Verdict */}
            {judgeResult && (
              <div className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22262E] pb-3.5">
                  <div className="flex items-center gap-2.5">
                    {judgeResult.verdict === "Accepted (AC)" ? (
                      <CheckCircle2 className="h-5 w-5 text-[#10B981]" />
                    ) : judgeResult.verdict === "Time Limit Exceeded" ? (
                      <Clock className="h-5 w-5 text-[#F59E0B]" />
                    ) : (
                      <XCircle className="h-5 w-5 text-[#EF4444]" />
                    )}

                    <div>
                      <div
                        className={cn(
                          "text-sm font-bold",
                          judgeResult.verdict === "Accepted (AC)"
                            ? "text-[#10B981]"
                            : judgeResult.verdict === "Time Limit Exceeded"
                            ? "text-[#F59E0B]"
                            : "text-[#EF4444]"
                        )}
                      >
                        {judgeResult.mode === "run" &&
                        judgeResult.verdict === "Accepted (AC)"
                          ? "Eksekusi Selesai"
                          : judgeResult.verdict}
                      </div>
                      {judgeResult.mode === "submit" && (
                        <div className="text-xs text-[#9CA3AF]">
                          Lulus{" "}
                          <span className="font-mono font-semibold text-[#F3F4F6] tabular-nums">
                            {judgeResult.passedCount ?? 0} /{" "}
                            {judgeResult.totalCount ?? 0}
                          </span>{" "}
                          test cases
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {typeof judgeResult.timeMs === "number" && (
                      <Badge variant="muted" className="font-mono tabular-nums">
                        {judgeResult.timeMs} ms
                      </Badge>
                    )}
                    <Badge variant="muted">
                      {judgeResult.engine === "judge0"
                        ? "Judge0 CE"
                        : judgeResult.engine === "local-gcc"
                        ? "GCC Lokal"
                        : "Dev Fallback"}
                    </Badge>
                  </div>
                </div>

                {judgeResult.note && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/8 px-3.5 py-2.5 text-xs text-[#FBBF24]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{judgeResult.note}</span>
                  </div>
                )}

                {judgeResult.compileOutput && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[#EF4444]">
                      Pesan Error Kompilasi
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-[#EF4444]/35 bg-[#090A0C] p-3.5 font-mono text-xs whitespace-pre-wrap text-[#F87171]">
                      {judgeResult.compileOutput}
                    </pre>
                  </div>
                )}

                {/* Output Mode Run */}
                {judgeResult.mode === "run" && !judgeResult.compileOutput && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-[#9CA3AF]">
                        Output Program (stdout)
                      </div>
                      <pre className="min-h-[56px] overflow-x-auto rounded-xl border border-[#22262E] bg-[#090A0C] p-3.5 font-mono text-xs whitespace-pre-wrap text-[#F3F4F6]">
                        {judgeResult.stdout || "(Output kosong)"}
                      </pre>
                    </div>
                    {judgeResult.stderr && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-medium text-[#EF4444]">
                          Standard Error (stderr)
                        </div>
                        <pre className="overflow-x-auto rounded-xl border border-[#EF4444]/35 bg-[#090A0C] p-3.5 font-mono text-xs whitespace-pre-wrap text-[#F87171]">
                          {judgeResult.stderr}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {/* Rincian Test Cases Mode Submit */}
                {judgeResult.mode === "submit" &&
                  judgeResult.results &&
                  judgeResult.results.length > 0 && (
                    <div className="space-y-2.5">
                      {judgeResult.results.map((tc) => (
                        <div
                          key={tc.index}
                          className={cn(
                            "rounded-xl border p-3.5 space-y-2.5",
                            tc.passed
                              ? "border-[#10B981]/30 bg-[#10B981]/6"
                              : "border-[#EF4444]/35 bg-[#090A0C]"
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {tc.passed ? (
                                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
                              )}
                              <span className="font-mono text-xs font-semibold text-[#F3F4F6]">
                                Test Case #{tc.index}
                              </span>
                              <Badge variant="muted">
                                {tc.isSample ? "Sample" : "Hidden"}
                              </Badge>
                            </div>
                            <Badge
                              variant={tc.passed ? "emerald" : "destructive"}
                            >
                              {tc.verdict}
                            </Badge>
                          </div>

                          {!tc.passed && tc.verdict !== "Compile Error" && (
                            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                              <div className="rounded-lg border border-[#22262E] bg-[#111317] p-2.5">
                                <div className="text-[11px] text-[#9CA3AF]">
                                  Input
                                </div>
                                <pre className="mt-1 font-mono text-xs whitespace-pre-wrap text-[#F3F4F6]">
                                  {tc.input}
                                </pre>
                              </div>
                              <div className="rounded-lg border border-[#EF4444]/30 bg-[#111317] p-2.5">
                                <div className="text-[11px] text-[#F87171]">
                                  Output Program
                                </div>
                                <pre className="mt-1 font-mono text-xs whitespace-pre-wrap text-[#F87171]">
                                  {tc.actualOutput || "(kosong)"}
                                </pre>
                              </div>
                              <div className="rounded-lg border border-[#10B981]/30 bg-[#111317] p-2.5">
                                <div className="text-[11px] text-[#34D399]">
                                  Expected Output
                                </div>
                                <pre className="mt-1 font-mono text-xs whitespace-pre-wrap text-[#34D399]">
                                  {tc.expectedOutput}
                                </pre>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal Tambah Soal CP Otomatis dari Berkas */}
      <Dialog
        open={addModalOpen}
        onOpenChange={(open) => {
          setAddModalOpen(open);
          if (!open) resetAddCPModal();
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Tambah Soal CP Bahasa C</DialogTitle>
              {modalStep === "preview" && genEngine && (
                <Badge variant={genEngine === "gemini" ? "emerald" : "warning"}>
                  {genEngine === "gemini" ? "Gemini AI" : "Parser Lokal"}
                </Badge>
              )}
            </div>
            <DialogDescription>
              {modalStep === "upload"
                ? "Cukup unggah file contoh soal CP (.pdf, .docx, .pptx, .txt, .md) — format input/output, test cases, hint, starter template, dan kunci jawaban C akan otomatis ter-generate."
                : `Pratinjau hasil generate otomatis${
                    genSourceName ? ` dari "${genSourceName}"` : ""
                  }. Kamu bisa langsung simpan atau sunting bagian tertentu.`}
            </DialogDescription>
          </DialogHeader>

          {modalStep === "upload" ? (
            <form onSubmit={handleGenerateCPFromFile} className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setCpDragging(true);
                }}
                onDragLeave={() => setCpDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setCpDragging(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  if (dropped) setCpFile(dropped);
                }}
                onClick={() => cpFileInputRef.current?.click()}
                className={cn(
                  "flex flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-10 text-center transition-colors cursor-pointer",
                  cpDragging
                    ? "border-[#10B981] bg-[#10B981]/10"
                    : cpFile
                    ? "border-[#10B981]/50 bg-[#10B981]/6"
                    : "border-[#2A303B] bg-[#090A0C] hover:border-[#3A4352] hover:bg-[#0F1216]"
                )}
              >
                <input
                  ref={cpFileInputRef}
                  type="file"
                  accept=".pdf,.docx,.pptx,.txt,.md"
                  className="hidden"
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    if (picked) setCpFile(picked);
                  }}
                />
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#22262E] bg-[#111317] text-[#10B981]">
                  {cpFile ? (
                    <FileText className="h-6 w-6" />
                  ) : (
                    <Upload className="h-6 w-6" />
                  )}
                </div>
                {cpFile ? (
                  <div className="mt-3 space-y-1">
                    <p className="text-sm font-semibold text-[#F3F4F6]">
                      {cpFile.name}
                    </p>
                    <p className="text-xs text-[#9CA3AF]">
                      {(cpFile.size / 1024).toFixed(1)} KB · Klik untuk mengganti file
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1">
                    <p className="text-sm font-medium text-[#F3F4F6]">
                      Tarik &amp; lepas file contoh soal CP di sini, atau klik untuk memilih
                    </p>
                    <p className="text-xs text-[#5C6470]">
                      Mendukung PDF soal SOCS/Lab BINUS, DOCX, PPTX, TXT, dan MD · Maksimal 15 MB
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9CA3AF]">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  value={cpInstruction}
                  onChange={(e) => setCpInstruction(e.target.value)}
                  placeholder="Contoh: Pastikan ada 4 hidden test cases dan gunakan tipe data long long..."
                  className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 text-sm text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#22262E] bg-[#090A0C] p-3.5 text-xs text-[#9CA3AF] leading-relaxed">
                <span className="font-semibold text-[#F3F4F6]">Yang di-generate otomatis: </span>
                Judul, tingkat kesulitan, topik algoritma, deskripsi soal, format input &amp; output, sample + hidden test cases, hint algoritma, starter template C, dan kunci jawaban bahasa C.
              </div>

              <DialogFooter className="sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setGenEngine(null);
                    setGenNote(undefined);
                    setGenSourceName("");
                    setModalStep("preview");
                  }}
                  className="text-xs text-[#9CA3AF] hover:text-[#F3F4F6] hover:underline cursor-pointer self-center sm:self-auto"
                >
                  Atau isi form secara manual
                </button>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddModalOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={generatingCP || !cpFile}>
                    {generatingCP ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Men-generate Soal CP...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Generate Otomatis
                      </>
                    )}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          ) : (
            <form onSubmit={handleCreateCPProblem} className="space-y-4">
              {genNote && (
                <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FBBF24]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{genNote}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Judul Soal
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Contoh: Jumlah Bilangan Prima"
                    className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] px-3 text-sm text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Tingkat Kesulitan
                  </label>
                  <Select value={newDifficulty} onValueChange={setNewDifficulty}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CP_DIFFICULTIES.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9CA3AF]">
                  Topik Algoritma
                </label>
                <input
                  type="text"
                  required
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="Contoh: String, Recursion, Sorting"
                  className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] px-3 text-sm text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9CA3AF]">
                  Deskripsi Soal
                </label>
                <textarea
                  required
                  rows={4}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Jelaskan cerita soal dan aturan pengerjaan..."
                  className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-3 text-sm text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Format Input
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={newInputFmt}
                    onChange={(e) => setNewInputFmt(e.target.value)}
                    placeholder="Satu bilangan bulat N..."
                    className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-2.5 text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Format Output
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={newOutputFmt}
                    onChange={(e) => setNewOutputFmt(e.target.value)}
                    placeholder="Cetak hasil perhitungan..."
                    className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-2.5 text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              </div>

              {/* Daftar Test Cases Dinamis (Sample + Hidden) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Test Cases ({newTestCases.length})
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setNewTestCases((prev) => [
                        ...prev,
                        { input: "", expectedOutput: "", isSample: false },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5 text-[#10B981]" />
                    Tambah Test Case
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {newTestCases.map((tc, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#22262E] bg-[#090A0C] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#F3F4F6]">
                            Case #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setNewTestCases((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, isSample: !item.isSample }
                                    : item
                                )
                              )
                            }
                            className="cursor-pointer"
                          >
                            <Badge variant={tc.isSample ? "emerald" : "muted"}>
                              {tc.isSample ? "Sample" : "Hidden"}
                            </Badge>
                          </button>
                        </div>

                        {newTestCases.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewTestCases((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#EF4444]/15 hover:text-[#EF4444] cursor-pointer"
                            title="Hapus test case"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <textarea
                          rows={2}
                          required={idx === 0}
                          value={tc.input}
                          onChange={(e) =>
                            setNewTestCases((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, input: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Input..."
                          className="w-full rounded-lg border border-[#22262E] bg-[#111317] p-2 font-mono text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                        />
                        <textarea
                          rows={2}
                          required={idx === 0}
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            setNewTestCases((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, expectedOutput: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Expected Output..."
                          className="w-full rounded-lg border border-[#22262E] bg-[#111317] p-2 font-mono text-xs text-[#34D399] focus:border-[#10B981] focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9CA3AF]">
                  Hint Algoritma
                </label>
                <input
                  type="text"
                  required
                  value={newHint}
                  onChange={(e) => setNewHint(e.target.value)}
                  placeholder="Petunjuk singkat pendekatan algoritma..."
                  className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] px-3 text-sm text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Starter Template (C)
                  </label>
                  <textarea
                    required
                    rows={6}
                    value={newStarter}
                    onChange={(e) => setNewStarter(e.target.value)}
                    className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-2.5 font-mono text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9CA3AF]">
                    Kunci Jawaban (C)
                  </label>
                  <textarea
                    required
                    rows={6}
                    value={newSolution}
                    onChange={(e) => setNewSolution(e.target.value)}
                    className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-2.5 font-mono text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              </div>

              <DialogFooter className="sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setModalStep("upload")}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Unggah File Lain
                </Button>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddModalOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button type="submit" disabled={creatingProblem}>
                    {creatingProblem ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Simpan ke Arena CP
                      </>
                    )}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
