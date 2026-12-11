"use client";

import * as React from "react";
import {
  Code2,
  Compass,
  Database,
  FileCheck2,
  GraduationCap,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UserCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AppTab = "launcher" | "exam" | "bank" | "cp";

interface SidebarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  hasActiveExam: boolean;
  totalQuestions: number;
  solvedCPCount: number;
  totalCPCount: number;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "launcher",
    label: "Mulai Latihan",
    description: "Atur sesi & paket soal",
    icon: Compass,
  },
  {
    id: "exam",
    label: "Ruang Ujian",
    description: "Kerjakan & lihat hasil",
    icon: FileCheck2,
  },
  {
    id: "bank",
    label: "Bank Soal",
    description: "Kelola & impor JSON",
    icon: Database,
  },
  {
    id: "cp",
    label: "Arena CP (C)",
    description: "Latihan bahasa C GCC",
    icon: Code2,
  },
];

export function Sidebar({
  activeTab,
  onTabChange,
  hasActiveExam,
  totalQuestions,
  solvedCPCount,
  totalCPCount,
}: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen]);

  const handleSelectTab = (tab: AppTab) => {
    onTabChange(tab);
    setMobileOpen(false);
  };

  const activeItem =
    NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const renderNavItems = (isCompact: boolean) => (
    <nav aria-label="Navigasi utama" className="flex-1 space-y-1.5 px-3 py-4">
      {!isCompact && (
        <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#5C6470]">
          Menu Utama
        </div>
      )}

      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={isCompact ? item.label : undefined}
            onClick={() => handleSelectTab(item.id)}
            className={cn(
              "group relative flex w-full items-center gap-3 rounded-xl border text-left transition-colors cursor-pointer",
              isCompact ? "justify-center px-2 py-2.5" : "px-3 py-2.5",
              isActive
                ? "border-[#2A303B] bg-[#181B20] text-[#F3F4F6]"
                : "border-transparent text-[#9CA3AF] hover:bg-[#16191F] hover:text-[#F3F4F6]"
            )}
          >
            {isActive && (
              <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#10B981]" />
            )}

            <Icon
              className={cn(
                "h-4.5 w-4.5 shrink-0 transition-colors",
                isActive
                  ? "text-[#10B981]"
                  : "text-[#5C6470] group-hover:text-[#9CA3AF]"
              )}
            />

            {!isCompact && (
              <>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium leading-tight">
                    {item.label}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#5C6470]">
                    {item.description}
                  </div>
                </div>

                {item.id === "exam" && hasActiveExam && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/35 bg-[#10B981]/12 px-2 py-0.5 text-[10px] font-medium text-[#34D399]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                    Aktif
                  </span>
                )}

                {item.id === "bank" && (
                  <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                    {totalQuestions}
                  </span>
                )}

                {item.id === "cp" && totalCPCount > 0 && (
                  <span className="rounded-full border border-[#22262E] bg-[#090A0C] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#9CA3AF]">
                    {solvedCPCount}/{totalCPCount}
                  </span>
                )}
              </>
            )}

            {isCompact && item.id === "exam" && hasActiveExam && (
              <span
                title="Sesi sedang berlangsung"
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#10B981]"
              />
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile Top Bar (< lg) */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[#22262E] bg-[#090A0C]/95 px-4 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            aria-label="Buka menu navigasi"
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#22262E] bg-[#111317] text-[#F3F4F6] transition-colors hover:bg-[#181B20] cursor-pointer"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectTab("launcher")}
            className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981]">
              <GraduationCap className="h-4.5 w-4.5" />
            </div>
            <span className="truncate text-sm font-bold tracking-tight text-[#F3F4F6]">
              BINUS Exam &amp; Quiz Practice
            </span>
          </button>
        </div>

        <span className="shrink-0 rounded-full border border-[#22262E] bg-[#111317] px-2.5 py-1 text-xs font-medium text-[#9CA3AF]">
          {activeItem.label}
        </span>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-[#22262E] bg-[#111317]">
            <div className="flex items-center justify-between gap-2 border-b border-[#22262E] px-4 py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981]">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#F3F4F6]">
                    BINUS Exam Practice
                  </div>
                  <div className="truncate text-[11px] text-[#9CA3AF]">
                    Computer Science
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup menu navigasi"
                onClick={() => setMobileOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#9CA3AF] transition-colors hover:bg-[#181B20] hover:text-[#F3F4F6] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {renderNavItems(false)}

            <div className="border-t border-[#22262E] p-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-[#22262E] bg-[#090A0C] px-3 py-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/12 text-[#10B981]">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#F3F4F6]">
                    Mode Langsung Pakai
                  </div>
                  <div className="truncate text-[11px] text-[#5C6470]">
                    Sesi Tamu · Tersimpan Lokal
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Fixed Left Sidebar (>= lg) */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:shrink-0 border-r border-[#22262E] bg-[#111317] transition-[width] duration-200",
          collapsed ? "lg:w-[76px]" : "lg:w-[248px]"
        )}
      >
        {/* Brand & Collapse Toggle */}
        <div
          className={cn(
            "flex items-center border-b border-[#22262E] py-4",
            collapsed ? "flex-col gap-3 px-2" : "justify-between gap-2 px-4"
          )}
        >
          <button
            type="button"
            onClick={() => handleSelectTab("launcher")}
            title="BINUS Exam & Quiz Practice"
            className="flex min-w-0 items-center gap-3 text-left cursor-pointer group"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981] transition-colors group-hover:bg-[#10B981]/18">
              <GraduationCap className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-[#F3F4F6]">
                  BINUS Exam &amp; Quiz
                </div>
                <div className="truncate text-[11px] text-[#9CA3AF]">
                  Practice · Computer Science
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-transparent text-[#9CA3AF] transition-colors hover:border-[#22262E] hover:bg-[#181B20] hover:text-[#F3F4F6] cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        {renderNavItems(collapsed)}

        {/* Sidebar Footer */}
        <div className="border-t border-[#22262E] p-3">
          {collapsed ? (
            <div
              title="Mode Langsung Pakai (Sesi Tamu)"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-[#22262E] bg-[#090A0C] text-[#10B981]"
            >
              <UserCheck className="h-4 w-4" />
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#22262E] bg-[#090A0C] px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/12 text-[#10B981]">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-[#F3F4F6]">
                  Mode Langsung Pakai
                </div>
                <div className="truncate text-[11px] text-[#5C6470]">
                  5 Mata Kuliah · Sesi Lokal
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
