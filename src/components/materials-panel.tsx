"use client";

import * as React from "react";
import {
  BookMarked,
  Check,
  CheckSquare,
  Eye,
  FileSpreadsheet,
  FileText,
  Info,
  Loader2,
  Presentation,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  COURSES,
  EXAM_TYPES,
  MATERIAL_CATEGORIES,
  OPTION_LABELS,
  type CourseName,
  type ExamType,
} from "@/lib/constants";
import type {
  GeneratedQuestionDraft,
  GenerateQuestionsResponse,
  QuestionDTO,
  StudyMaterialDTO,
} from "@/lib/types";
import { cn } from "@/lib/utils";

interface MaterialsPanelProps {
  materials: StudyMaterialDTO[];
  onMaterialCreated: (material: StudyMaterialDTO) => void;
  onMaterialDeleted: (id: string) => void;
  onQuestionsImported: (questions: QuestionDTO[]) => void;
  onSwitchToQuestionList: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileIcon(fileType: string) {
  if (fileType === "pptx") return Presentation;
  if (fileType === "pdf") return FileText;
  return FileSpreadsheet;
}

interface EditableDraft extends GeneratedQuestionDraft {
  selected: boolean;
}

export function MaterialsPanel({
  materials,
  onMaterialCreated,
  onMaterialDeleted,
  onQuestionsImported,
  onSwitchToQuestionList,
}: MaterialsPanelProps) {
  // Form Upload Berkas
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [uploadCourse, setUploadCourse] = React.useState<string>(COURSES[0]);
  const [uploadCategory, setUploadCategory] = React.useState<string>(
    MATERIAL_CATEGORIES[0]
  );
  const [uploadTitle, setUploadTitle] = React.useState("");
  const [uploading, setUploading] = React.useState(false);

  // Filter daftar berkas
  const [filterCourse, setFilterCourse] = React.useState<string>("ALL");
  const [filterCategory, setFilterCategory] = React.useState<string>("ALL");
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [previewMaterial, setPreviewMaterial] =
    React.useState<StudyMaterialDTO | null>(null);

  // Seleksi berkas untuk generate soal
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [genCourse, setGenCourse] = React.useState<CourseName>(COURSES[0]);
  const [genType, setGenType] = React.useState<ExamType>("UTS");
  const [genCount, setGenCount] = React.useState<number>(5);
  const [genInstruction, setGenInstruction] = React.useState("");
  const [generating, setGenerating] = React.useState(false);

  // Modal Preview & Sunting Draf Soal
  const [draftModalOpen, setDraftModalOpen] = React.useState(false);
  const [draftEngine, setDraftEngine] = React.useState<
    "gemini" | "local-fallback"
  >("local-fallback");
  const [draftNote, setDraftNote] = React.useState<string | undefined>(
    undefined
  );
  const [drafts, setDrafts] = React.useState<EditableDraft[]>([]);
  const [savingDrafts, setSavingDrafts] = React.useState(false);

  const filteredMaterials = React.useMemo(() => {
    return materials.filter((m) => {
      if (filterCourse !== "ALL" && m.course !== filterCourse) return false;
      if (filterCategory !== "ALL" && m.category !== filterCategory)
        return false;
      return true;
    });
  }, [materials, filterCourse, filterCategory]);

  const selectedMaterials = React.useMemo(() => {
    const idSet = new Set(selectedIds);
    return materials.filter((m) => idSet.has(m.id));
  }, [materials, selectedIds]);

  const toggleSelectMaterial = (mat: StudyMaterialDTO) => {
    setSelectedIds((prev) => {
      const exists = prev.includes(mat.id);
      const next = exists
        ? prev.filter((id) => id !== mat.id)
        : [...prev, mat.id];
      if (!exists && prev.length === 0 && (COURSES as readonly string[]).includes(mat.course)) {
        setGenCourse(mat.course as CourseName);
      }
      return next;
    });
  };

  const handleFilePicked = (file: File | null) => {
    if (!file) return;
    setSelectedFile(file);
    if (!uploadTitle.trim()) {
      setUploadTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Pilih berkas PPTX, PDF, DOCX, TXT, atau MD terlebih dahulu.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("course", uploadCourse);
      formData.append("category", uploadCategory);
      if (uploadTitle.trim()) {
        formData.append("title", uploadTitle.trim());
      }

      const res = await fetch("/api/materials", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(
          data.issues?.[0]?.message || data.error || "Gagal mengunggah berkas."
        );
        return;
      }

      const created: StudyMaterialDTO = data.material;
      onMaterialCreated(created);
      setSelectedIds((prev) => [created.id, ...prev]);
      if ((COURSES as readonly string[]).includes(created.course)) {
        setGenCourse(created.course as CourseName);
      }
      setSelectedFile(null);
      setUploadTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success(
        `Berkas "${created.title}" berhasil diunggah & diekstrak (${created.slideCount} ${
          created.fileType === "pptx" ? "slide" : "bagian"
        }).`
      );
    } catch {
      toast.error("Terjadi kesalahan jaringan saat mengunggah berkas.");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/materials/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Gagal menghapus berkas.");
        return;
      }
      onMaterialDeleted(id);
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      toast.success("Berkas dihapus dari daftar materi.");
    } catch {
      toast.error("Gagal menghubungi server saat menghapus berkas.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleGenerateQuestions = async () => {
    if (selectedIds.length === 0) {
      toast.error("Pilih minimal 1 berkas materi atau referensi soal.");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/materials/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          materialIds: selectedIds,
          course: genCourse,
          type: genType,
          count: genCount,
          instruction: genInstruction.trim() || undefined,
        }),
      });
      const data: GenerateQuestionsResponse & {
        error?: string;
        issues?: Array<{ message: string }>;
      } = await res.json();

      if (!res.ok) {
        toast.error(
          data.issues?.[0]?.message ||
            data.error ||
            "Gagal membuat draf soal dari berkas."
        );
        return;
      }

      if (!data.questions || data.questions.length === 0) {
        toast.warning("Tidak ada soal yang dapat dibuat dari berkas terpilih.");
        return;
      }

      setDraftEngine(data.engine);
      setDraftNote(data.note);
      setDrafts(data.questions.map((q) => ({ ...q, selected: true })));
      setDraftModalOpen(true);
    } catch {
      toast.error("Terjadi kesalahan jaringan saat membuat draf soal.");
    } finally {
      setGenerating(false);
    }
  };

  const updateDraft = (index: number, patch: Partial<EditableDraft>) => {
    setDrafts((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const updateDraftOption = (
    draftIndex: number,
    optIndex: number,
    value: string
  ) => {
    setDrafts((prev) =>
      prev.map((item, i) => {
        if (i !== draftIndex) return item;
        const nextOpts: [string, string, string, string] = [...item.options];
        nextOpts[optIndex] = value;
        return { ...item, options: nextOpts };
      })
    );
  };

  const selectedDraftCount = drafts.filter((d) => d.selected).length;

  const handleSaveDraftsToBank = async () => {
    const chosen = drafts
      .filter((d) => d.selected)
      .map((d) => ({
        course: d.course,
        type: d.type,
        difficulty: d.difficulty,
        question: d.question,
        code: d.code && d.code.trim().length > 0 ? d.code : null,
        options: d.options,
        answer: d.answer,
        explanation: d.explanation,
      }));

    if (chosen.length === 0) {
      toast.error("Pilih minimal 1 draf soal untuk disimpan.");
      return;
    }

    setSavingDrafts(true);
    try {
      const res = await fetch("/api/questions/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chosen),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(
          data.issues?.[0]?.message ||
            data.error ||
            "Gagal menyimpan draf ke Bank Soal."
        );
        return;
      }

      onQuestionsImported(data.questions ?? []);
      setDraftModalOpen(false);
      toast.success(
        `${data.importedCount} soal dari materi berhasil disimpan ke Bank Soal!`
      );
      onSwitchToQuestionList();
    } catch {
      toast.error("Terjadi kesalahan jaringan saat menyimpan ke Bank Soal.");
    } finally {
      setSavingDrafts(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Bagian 1: Form Upload PPT Materi & Referensi Soal BINUS */}
      <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 sm:p-6">
        <div className="flex flex-col gap-1 border-b border-[#22262E] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6] sm:text-lg">
              Unggah PPT Materi &amp; Referensi Soal BINUS
            </h2>
            <p className="text-xs sm:text-sm text-[#9CA3AF]">
              Unggah slide kuliah (.pptx), PDF soal lama/handout (.pdf), dokumen Word (.docx), atau catatan (.txt/.md) untuk dijadikan bahan pembuatan soal latihan.
            </p>
          </div>
          <Badge variant="emerald" className="self-start sm:self-auto">
            PPTX · PDF · DOCX · TXT/MD
          </Badge>
        </div>

        <form onSubmit={handleUploadSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9CA3AF]">
                Mata Kuliah
              </label>
              <Select value={uploadCourse} onValueChange={setUploadCourse}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COURSES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9CA3AF]">
                Kategori Berkas
              </label>
              <Select value={uploadCategory} onValueChange={setUploadCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATERIAL_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9CA3AF]">
                Judul Berkas (Opsional)
              </label>
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Otomatis mengikuti nama file..."
                className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 text-sm text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
              />
            </div>
          </div>

          {/* Dropzone Berkas */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const dropped = e.dataTransfer.files?.[0] ?? null;
              handleFilePicked(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-7 text-center transition-colors cursor-pointer",
              isDragging
                ? "border-[#10B981] bg-[#10B981]/10"
                : selectedFile
                ? "border-[#10B981]/50 bg-[#10B981]/6"
                : "border-[#2A303B] bg-[#090A0C] hover:border-[#3A4352] hover:bg-[#0F1216]"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pptx,.pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
            />
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#22262E] bg-[#111317] text-[#10B981]">
              <Upload className="h-5 w-5" />
            </div>
            {selectedFile ? (
              <div className="mt-3 space-y-1">
                <p className="text-sm font-semibold text-[#F3F4F6]">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-[#9CA3AF]">
                  {formatFileSize(selectedFile.size)} · Klik untuk mengganti berkas
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-1">
                <p className="text-sm font-medium text-[#F3F4F6]">
                  Tarik &amp; lepas berkas di sini, atau klik untuk memilih
                </p>
                <p className="text-xs text-[#5C6470]">
                  Mendukung PPTX, PDF, DOCX, TXT, dan MD · Maksimal 15 MB
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={uploading || !selectedFile}>
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengekstrak Teks Berkas...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Unggah &amp; Ekstrak Berkas
                </>
              )}
            </Button>
          </div>
        </form>
      </section>

      {/* Bagian 2: Panel Generator Soal dari Berkas Terpilih */}
      <section className="rounded-2xl border border-[#22262E] bg-[#111317] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-2 border-b border-[#22262E] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6] sm:text-lg">
              Buat Soal Referensi dari Berkas Terpilih
            </h2>
            <p className="text-xs sm:text-sm text-[#9CA3AF]">
              Centang 1 atau beberapa berkas di bawah (kombinasi PPT Materi + Referensi Soal BINUS memberikan hasil paling akurat).
            </p>
          </div>
          <Badge
            variant={selectedIds.length > 0 ? "emerald" : "muted"}
            className="self-start sm:self-auto font-mono tabular-nums"
          >
            {selectedIds.length} berkas dipilih
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
          <div className="md:col-span-4 space-y-1.5">
            <label className="text-xs font-medium text-[#9CA3AF]">
              Mata Kuliah Soal
            </label>
            <Select
              value={genCourse}
              onValueChange={(v) => setGenCourse(v as CourseName)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COURSES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-medium text-[#9CA3AF]">
              Tipe Evaluasi
            </label>
            <Select
              value={genType}
              onValueChange={(v) => setGenType(v as ExamType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXAM_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-medium text-[#9CA3AF]">
              Jumlah Soal
            </label>
            <Select
              value={String(genCount)}
              onValueChange={(v) => setGenCount(Number(v))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[3, 5, 8, 10].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} Soal
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-3 flex items-end">
            <Button
              type="button"
              disabled={generating || selectedIds.length === 0}
              onClick={handleGenerateQuestions}
              className="w-full"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyusun Soal...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Buat Draf Soal
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#9CA3AF]">
            Instruksi Fokus Tambahan (Opsional)
          </label>
          <input
            type="text"
            value={genInstruction}
            onChange={(e) => setGenInstruction(e.target.value)}
            placeholder="Contoh: Fokus pada tracing kode pointer & rekursi sesuai gaya UTS BINUS..."
            className="h-10 w-full rounded-xl border border-[#22262E] bg-[#090A0C] px-3.5 text-sm text-[#F3F4F6] placeholder:text-[#5C6470] focus:border-[#10B981] focus:outline-none"
          />
        </div>

        {selectedMaterials.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#9CA3AF]">Sumber aktif:</span>
            {selectedMaterials.map((m) => (
              <Badge
                key={m.id}
                variant={
                  m.category === "Referensi Soal BINUS" ? "warning" : "emerald"
                }
              >
                {m.title} ({m.fileType.toUpperCase()})
              </Badge>
            ))}
          </div>
        )}
      </section>

      {/* Bagian 3: Daftar Berkas Tersimpan */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-[#10B981]" />
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              Koleksi Berkas Materi &amp; Referensi ({filteredMaterials.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <Select value={filterCourse} onValueChange={setFilterCourse}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter Matkul" />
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
            <div className="w-44">
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Filter Kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Kategori</SelectItem>
                  {MATERIAL_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {filteredMaterials.length === 0 ? (
          <div className="rounded-2xl border border-[#22262E] bg-[#111317] px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#F3F4F6]">
              Belum ada berkas materi atau referensi soal BINUS yang diunggah.
            </p>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Unggah slide PPTX atau PDF referensi di atas, lalu centang berkas untuk membuat soal latihan secara otomatis.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {filteredMaterials.map((mat) => {
              const Icon = getFileIcon(mat.fileType);
              const isSelected = selectedIds.includes(mat.id);
              const unitLabel =
                mat.fileType === "pptx"
                  ? "slide"
                  : mat.fileType === "pdf"
                  ? "halaman"
                  : "bagian";

              return (
                <div
                  key={mat.id}
                  onClick={() => toggleSelectMaterial(mat)}
                  className={cn(
                    "flex flex-col justify-between rounded-2xl border p-4 transition-colors cursor-pointer",
                    isSelected
                      ? "border-[#10B981] bg-[#10B981]/8"
                      : "border-[#22262E] bg-[#111317] hover:bg-[#181B20]"
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="mt-0.5 text-[#10B981]">
                          {isSelected ? (
                            <CheckSquare className="h-4.5 w-4.5" />
                          ) : (
                            <Square className="h-4.5 w-4.5 text-[#5C6470]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="muted" className="font-mono text-[10px]">
                              <Icon className="h-3 w-3 text-[#10B981]" />
                              {mat.fileType.toUpperCase()}
                            </Badge>
                            <Badge
                              variant={
                                mat.category === "Referensi Soal BINUS"
                                  ? "warning"
                                  : "emerald"
                              }
                            >
                              {mat.category}
                            </Badge>
                          </div>
                          <h3 className="mt-2 truncate text-sm font-semibold text-[#F3F4F6]">
                            {mat.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#9CA3AF]">
                            {mat.course} · {mat.slideCount} {unitLabel} ·{" "}
                            {formatFileSize(mat.fileSize)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="line-clamp-2 rounded-xl border border-[#22262E] bg-[#090A0C] px-3 py-2 text-xs leading-relaxed text-[#9CA3AF]">
                      {mat.extractedText.replace(/\s+/g, " ").slice(0, 180)}
                    </p>
                  </div>

                  <div
                    className="mt-3.5 flex items-center justify-between border-t border-[#22262E] pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPreviewMaterial(mat)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Lihat Teks Ekstrak
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={deletingId === mat.id}
                      onClick={() => handleDeleteMaterial(mat.id)}
                      className="text-[#9CA3AF] hover:bg-[#EF4444]/12 hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Preview Isi Teks Ekstrak */}
      <Dialog
        open={Boolean(previewMaterial)}
        onOpenChange={(open) => !open && setPreviewMaterial(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewMaterial?.title}</DialogTitle>
            <DialogDescription>
              {previewMaterial?.course} · {previewMaterial?.category} ·{" "}
              {previewMaterial?.fileName}
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-[55vh] overflow-y-auto rounded-xl border border-[#22262E] bg-[#090A0C] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-[#F3F4F6]">
            {previewMaterial?.extractedText}
          </pre>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPreviewMaterial(null)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Preview & Sunting Draf Soal Hasil Generate */}
      <Dialog open={draftModalOpen} onOpenChange={setDraftModalOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Pratinjau &amp; Sunting Draf Soal</DialogTitle>
              <Badge
                variant={draftEngine === "gemini" ? "emerald" : "warning"}
              >
                {draftEngine === "gemini"
                  ? "Gemini AI"
                  : "Ekstraktor Lokal (Fallback)"}
              </Badge>
            </div>
            <DialogDescription>
              Periksa, sunting, atau pilih soal yang ingin dimasukkan ke Bank Soal.
            </DialogDescription>
          </DialogHeader>

          {draftNote && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FBBF24]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{draftNote}</span>
            </div>
          )}

          <div className="space-y-4">
            {drafts.map((draft, dIdx) => (
              <div
                key={dIdx}
                className={cn(
                  "rounded-2xl border p-4 space-y-3 transition-colors",
                  draft.selected
                    ? "border-[#2A303B] bg-[#090A0C]"
                    : "border-[#22262E] bg-[#090A0C]/40 opacity-55"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft(dIdx, { selected: !draft.selected })
                    }
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#F3F4F6] cursor-pointer"
                  >
                    {draft.selected ? (
                      <CheckSquare className="h-4 w-4 text-[#10B981]" />
                    ) : (
                      <Square className="h-4 w-4 text-[#5C6470]" />
                    )}
                    <span>Draf Soal #{dIdx + 1}</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="default">{draft.course}</Badge>
                    <Badge variant="muted">{draft.type}</Badge>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[#9CA3AF]">
                    Pertanyaan
                  </label>
                  <textarea
                    rows={2}
                    value={draft.question}
                    onChange={(e) =>
                      updateDraft(dIdx, { question: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#22262E] bg-[#111317] p-2.5 text-sm text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                  />
                </div>

                {draft.code !== null && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-[#9CA3AF]">
                      Potongan Kode
                    </label>
                    <textarea
                      rows={3}
                      value={draft.code ?? ""}
                      onChange={(e) =>
                        updateDraft(dIdx, {
                          code: e.target.value.trim() ? e.target.value : null,
                        })
                      }
                      className="w-full rounded-xl border border-[#22262E] bg-[#111317] p-2.5 font-mono text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {OPTION_LABELS.map((label, oIdx) => (
                    <div key={label} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateDraft(dIdx, { answer: oIdx })}
                        title={`Pilih ${label} sebagai kunci jawaban`}
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold cursor-pointer",
                          draft.answer === oIdx
                            ? "border-[#10B981] bg-[#10B981] text-[#052E1F]"
                            : "border-[#22262E] bg-[#111317] text-[#9CA3AF] hover:bg-[#181B20]"
                        )}
                      >
                        {label}
                      </button>
                      <input
                        type="text"
                        value={draft.options[oIdx]}
                        onChange={(e) =>
                          updateDraftOption(dIdx, oIdx, e.target.value)
                        }
                        className="h-8 flex-1 rounded-lg border border-[#22262E] bg-[#111317] px-2.5 text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-[#9CA3AF]">
                    Pembahasan
                  </label>
                  <textarea
                    rows={2}
                    value={draft.explanation}
                    onChange={(e) =>
                      updateDraft(dIdx, { explanation: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#22262E] bg-[#111317] p-2.5 text-xs text-[#F3F4F6] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraftModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={savingDrafts || selectedDraftCount === 0}
              onClick={handleSaveDraftsToBank}
            >
              {savingDrafts ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Simpan {selectedDraftCount} Soal ke Bank Soal
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
