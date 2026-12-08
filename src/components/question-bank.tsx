"use client";

import * as React from "react";
import {
  BookOpen,
  CheckCircle2,
  FileJson,
  FolderUp,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { MaterialsPanel } from "@/components/materials-panel";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  COURSES,
  DIFFICULTY_LABELS,
  EXAM_TYPES,
  OPTION_LABELS,
  QUESTION_DIFFICULTIES,
} from "@/lib/constants";
import type { QuestionDTO, StudyMaterialDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

interface QuestionBankProps {
  questions: QuestionDTO[];
  materials: StudyMaterialDTO[];
  onQuestionsImported: (questions: QuestionDTO[]) => void;
  onQuestionDeleted: (id: string) => void;
  onMaterialCreated: (material: StudyMaterialDTO) => void;
  onMaterialDeleted: (id: string) => void;
}

const SAMPLE_IMPORT_JSON = JSON.stringify(
  [
    {
      course: "Algorithm & Programming",
      type: "Quiz",
      question:
        "Berapa banyak byte memori yang umumnya digunakan tipe data char di bahasa C standar?",
      code: "printf(\"%zu\\n\", sizeof(char));",
      options: ["1 byte", "2 byte", "4 byte", "8 byte"],
      answer: 0,
      explanation:
        "Standar bahasa C menjamin sizeof(char) selalu bernilai tepat 1 byte pada seluruh arsitektur.",
    },
    {
      course: "Linear Algebra",
      type: "UTS",
      question:
        "Jika A adalah matriks identitas berukuran 3×3 (I₃), berapakah nilai trace dan determinannya?",
      code: null,
      options: [
        "Trace = 1, Determinan = 3",
        "Trace = 3, Determinan = 1",
        "Trace = 3, Determinan = 3",
        "Trace = 0, Determinan = 1",
      ],
      answer: 1,
      explanation:
        "Trace adalah jumlah entri diagonal utama (1 + 1 + 1 = 3), sedangkan determinan matriks identitas selalu 1.",
    },
  ],
  null,
  2
);

export function QuestionBank({
  questions,
  materials,
  onQuestionsImported,
  onQuestionDeleted,
  onMaterialCreated,
  onMaterialDeleted,
}: QuestionBankProps) {
  const [subTab, setSubTab] = React.useState<"questions" | "materials">(
    "questions"
  );
  const [search, setSearch] = React.useState("");
  const [courseFilter, setCourseFilter] = React.useState<string>("ALL");
  const [typeFilter, setTypeFilter] = React.useState<string>("ALL");
  const [difficultyFilter, setDifficultyFilter] = React.useState<string>("ALL");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Modal Import JSON
  const [importOpen, setImportOpen] = React.useState(false);
  const [importText, setImportText] = React.useState("");
  const [importError, setImportError] = React.useState<string | null>(null);
  const [submittingImport, setSubmittingImport] = React.useState(false);

  const filteredQuestions = React.useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (courseFilter !== "ALL" && q.course !== courseFilter) return false;
      if (typeFilter !== "ALL" && q.type !== typeFilter) return false;
      if (difficultyFilter !== "ALL" && q.difficulty !== difficultyFilter)
        return false;
      if (qLower) {
        const hay = `${q.question} ${q.explanation} ${q.course} ${q.code ?? ""}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, search, courseFilter, typeFilter, difficultyFilter]);

  const handleImportJson = async () => {
    setImportError(null);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(importText);
    } catch {
      setImportError(
        "JSON tidak valid. Pastikan tanda kutip ganda, koma, dan kurung siku sudah benar."
      );
      return;
    }

    setSubmittingImport(true);
    try {
      const res = await fetch("/api/questions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsedJson),
      });
      const data = await res.json();
      if (!res.ok) {
        const issueLines = Array.isArray(data.issues)
          ? data.issues
              .map(
                (i: { path: string; message: string }) =>
                  `[${i.path || "root"}] ${i.message}`
              )
              .join("\n")
          : data.error || "Validasi impor gagal.";
        setImportError(issueLines);
        return;
      }
      onQuestionsImported(data.questions ?? []);
      toast.success(`${data.importedCount} soal berhasil diimpor ke Bank Soal.`);
      setImportText("");
      setImportOpen(false);
    } catch {
      setImportError("Terjadi kesalahan jaringan saat mengimpor JSON.");
    } finally {
      setSubmittingImport(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/questions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Gagal menghapus soal.");
        return;
      }
      onQuestionDeleted(id);
      toast.success("Soal dihapus dari Bank Soal.");
    } catch {
      toast.error("Gagal menghubungi server saat menghapus soal.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Tombol Aksi */}
      <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#F3F4F6] sm:text-3xl">
            Bank Soal
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[#9CA3AF] leading-relaxed">
            Kelola koleksi soal, impor JSON, atau unggah PPT materi &amp; referensi soal BINUS untuk membuat soal latihan otomatis.
          </p>
        </div>

        <div className="flex flex-row flex-nowrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            className="flex-1 md:flex-none"
            onClick={() => {
              setImportError(null);
              setImportOpen(true);
            }}
          >
            <FileJson className="h-4 w-4 text-[#10B981]" />
            Import JSON
          </Button>
          <Button
            className="flex-1 md:flex-none"
            onClick={() => setSubTab("materials")}
          >
            <FolderUp className="h-4 w-4" />
            Upload PPT / Referensi
          </Button>
        </div>
      </section>

      <Tabs
        value={subTab}
        onValueChange={(v) => setSubTab(v as "questions" | "materials")}
        className="space-y-5"
      >
        <TabsList className="bg-[#111317] p-1">
          <TabsTrigger value="questions" className="gap-2 px-4">
            <BookOpen className="h-4 w-4 text-[#10B981]" />
            <span>Daftar Soal</span>
            <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
              {questions.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="materials" className="gap-2 px-4">
            <FolderUp className="h-4 w-4 text-[#10B981]" />
            <span>Materi &amp; Referensi BINUS</span>
            <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
              {materials.length}
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="questions" className="space-y-6 mt-0">

      {/* Bar Pencarian & Filter */}
      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-[#22262E] bg-[#111317] p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6470]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari teks pertanyaan, kode, atau pembahasan..."
            className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] pl-10 pr-3.5 text-sm text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <Select value={courseFilter} onValueChange={setCourseFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter Mata Kuliah" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Mata Kuliah</SelectItem>
              {COURSES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Tipe" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Tipe</SelectItem>
              {EXAM_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2">
          <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Kesulitan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Level</SelectItem>
              {QUESTION_DIFFICULTIES.map((d) => (
                <SelectItem key={d} value={d}>
                  {DIFFICULTY_LABELS[d]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* Ringkasan Filter */}
      <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
        <span>
          Menampilkan{" "}
          <strong className="font-mono text-[#F3F4F6] tabular-nums">
            {filteredQuestions.length}
          </strong>{" "}
          dari{" "}
          <strong className="font-mono text-[#F3F4F6] tabular-nums">
            {questions.length}
          </strong>{" "}
          soal
        </span>
        {(search ||
          courseFilter !== "ALL" ||
          typeFilter !== "ALL" ||
          difficultyFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCourseFilter("ALL");
              setTypeFilter("ALL");
              setDifficultyFilter("ALL");
            }}
            className="text-[#10B981] hover:underline cursor-pointer"
          >
            Reset filter
          </button>
        )}
      </div>

      {/* Daftar Soal */}
      {filteredQuestions.length === 0 ? (
        <div className="rounded-2xl border border-[#22262E] bg-[#111317] px-6 py-16 text-center">
          <p className="text-sm font-medium text-[#F3F4F6]">
            Tidak ada soal yang sesuai dengan pencarian atau filter saat ini.
          </p>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Coba ubah kata kunci, impor melalui Import JSON, atau unggah PPT materi &amp; referensi soal BINUS.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q) => (
            <article
              key={q.id}
              className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 transition-colors hover:border-[#2C3340] space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">{q.course}</Badge>
                  <Badge variant="muted">{q.type}</Badge>
                  {q.difficulty && (
                    <Badge
                      variant={
                        q.difficulty === "Easy"
                          ? "emerald"
                          : q.difficulty === "Hard"
                          ? "destructive"
                          : "warning"
                      }
                    >
                      {q.difficulty}
                    </Badge>
                  )}
                  <Badge variant="emerald">
                    <CheckCircle2 className="h-3 w-3" />
                    Kunci: {OPTION_LABELS[q.answer]}
                  </Badge>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  disabled={deletingId === q.id}
                  onClick={() => handleDelete(q.id)}
                  className="text-[#9CA3AF] hover:bg-[#EF4444]/12 hover:text-[#EF4444]"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Hapus</span>
                </Button>
              </div>

              <p className="text-sm sm:text-[15px] font-medium leading-relaxed text-[#F3F4F6]">
                {q.question}
              </p>

              {q.code && <CodeBlock code={q.code} label="Kode Soal" />}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {q.options.map((opt, idx) => {
                  const isKey = idx === q.answer;
                  return (
                    <div
                      key={idx}
                      className={cn(
                        "flex items-start gap-2.5 rounded-xl border px-3 py-2 text-xs sm:text-sm",
                        isKey
                          ? "border-[#10B981]/45 bg-[#10B981]/10 text-[#F3F4F6]"
                          : "border-[#22262E] bg-[#090A0C] text-[#9CA3AF]"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold",
                          isKey
                            ? "bg-[#10B981] text-[#052E1F]"
                            : "bg-[#181B20] text-[#9CA3AF]"
                        )}
                      >
                        {OPTION_LABELS[idx]}
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[#22262E] bg-[#090A0C] px-4 py-3 text-xs leading-relaxed text-[#9CA3AF]">
                <span className="font-semibold text-[#F3F4F6]">Pembahasan: </span>
                {q.explanation}
              </div>
            </article>
          ))}
        </div>
      )}
        </TabsContent>

        <TabsContent value="materials" className="mt-0">
          <MaterialsPanel
            materials={materials}
            onMaterialCreated={onMaterialCreated}
            onMaterialDeleted={onMaterialDeleted}
            onQuestionsImported={onQuestionsImported}
            onSwitchToQuestionList={() => setSubTab("questions")}
          />
        </TabsContent>
      </Tabs>

      {/* Modal Import JSON */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Bank Soal via JSON</DialogTitle>
            <DialogDescription>
              Tempel array JSON berisi daftar soal. Setiap item akan divalidasi otomatis menggunakan skema Zod.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#9CA3AF]">
                Array JSON Soal
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setImportText(SAMPLE_IMPORT_JSON);
                  setImportError(null);
                }}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                Muat Contoh Format
              </Button>
            </div>

            <textarea
              rows={12}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='[{"course": "Algorithm & Programming", "type": "Quiz", "question": "...", "code": null, "options": ["A","B","C","D"], "answer": 0, "explanation": "..."}]'
              className="w-full rounded-xl border border-[#22262E] bg-[#090A0C] p-3.5 font-mono text-xs leading-relaxed text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
            />

            {importError && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 font-mono text-xs whitespace-pre-wrap text-[#F87171]">
                {importError}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={submittingImport || !importText.trim()}
              onClick={handleImportJson}
            >
              {submittingImport ? "Mengimpor..." : "Validasi & Impor Soal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
