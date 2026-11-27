"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTheme } from "@/lib/useTheme";
import {
  MoonIcon,
  SunIcon,
  CellBioIcon,
  DnaIcon,
  BoltIcon,
  BrainIcon,
  EyeIcon,
  MicIcon,
  PlugIcon,
  HelpCircleIcon,
} from "@/components/ui/icons";

export interface PlaygroundNavItem {
  href: string;
  label: string;
  shortLabel: string;
  description: string;
  accentText: string;
  accentBg: string;
  activePill: string;
  Icon: React.ComponentType<{ className?: string }>;
}

export const AI_LABS: PlaygroundNavItem[] = [
  {
    href: "/agents",
    label: "Agent Sandbox",
    shortLabel: "Agents",
    description: "Multi-agent workflows & HITL gates",
    accentText: "text-emerald-600 dark:text-emerald-400",
    accentBg: "bg-emerald-500/10 border-emerald-500/20",
    activePill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    Icon: BoltIcon,
  },
  {
    href: "/rag",
    label: "RAG Sandbox",
    shortLabel: "RAG",
    description: "Client-side PDF vectors & DeepSeek",
    accentText: "text-purple-600 dark:text-purple-400",
    accentBg: "bg-purple-500/10 border-purple-500/20",
    activePill: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35",
    Icon: BrainIcon,
  },
  {
    href: "/vision",
    label: "Vision Sandbox",
    shortLabel: "Vision",
    description: "OCR, Vision LLM & YOLOe masks",
    accentText: "text-cyan-600 dark:text-cyan-400",
    accentBg: "bg-cyan-500/10 border-cyan-500/20",
    activePill: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/35",
    Icon: EyeIcon,
  },
  {
    href: "/audio",
    label: "Audio Sandbox",
    shortLabel: "Audio",
    description: "MAI-Transcribe-2 & note structuring",
    accentText: "text-amber-600 dark:text-amber-400",
    accentBg: "bg-amber-500/10 border-amber-500/20",
    activePill: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
    Icon: MicIcon,
  },
  {
    href: "/mcp",
    label: "MCP Sandbox",
    shortLabel: "MCP",
    description: "ICD-10 SSE server & clinical EHR",
    accentText: "text-blue-600 dark:text-blue-400",
    accentBg: "bg-blue-500/10 border-blue-500/20",
    activePill: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/35",
    Icon: PlugIcon,
  },
  {
    href: "/nca",
    label: "NCA Bio-Lab",
    shortLabel: "NCA Bio",
    description: "Self-healing neural cellular automata",
    accentText: "text-emerald-600 dark:text-emerald-400",
    accentBg: "bg-emerald-500/10 border-emerald-500/20",
    activePill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    Icon: CellBioIcon,
  },
  {
    href: "/neural-evolution",
    label: "Neuro-Evolution",
    shortLabel: "Neural Lab",
    description: "Genetic neural survival arena",
    accentText: "text-pink-600 dark:text-pink-400",
    accentBg: "bg-pink-500/10 border-pink-500/20",
    activePill: "bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/35",
    Icon: DnaIcon,
  },
];

interface PlaygroundHeaderProps {
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  soundActiveClass?: string;
  onOpenHowItWorks?: () => void;
  brandAccentClass?: string;
}

export function PlaygroundHeader({
  soundEnabled,
  onToggleSound,
  soundActiveClass = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40",
  onOpenHowItWorks,
  brandAccentClass = "text-emerald-600 dark:text-emerald-400",
}: PlaygroundHeaderProps) {
  const pathname = usePathname();
  const { isDarkMode, setIsDarkMode } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const hasSoundToggle = typeof soundEnabled === "boolean" && typeof onToggleSound === "function";

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-zinc-200 dark:border-white/[0.06] backdrop-blur-xl transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="relative w-9 h-9 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <Image
              src="/icon.png"
              alt="Osama Alam Logo"
              width={36}
              height={36}
              className="w-9 h-9 object-contain rounded-full"
              priority
            />
          </div>
          <div className="flex flex-col">
            <span className={`font-bold text-sm tracking-tight transition-colors ${brandAccentClass}`}>
              Osama Alam
            </span>
            <span className="text-[10px] font-mono tracking-widest text-zinc-500 dark:text-zinc-400 uppercase">
              AI Architect &amp; Founder
            </span>
          </div>
        </Link>

        {/* Desktop Pill Lab Switcher */}
        <nav
          aria-label="AI Sandboxes"
          className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-zinc-100/80 dark:bg-white/[0.03] border border-zinc-200/80 dark:border-white/[0.06]"
        >
          {AI_LABS.map((lab) => {
            const isActive = pathname === lab.href;
            const LabIcon = lab.Icon;
            return (
              <Link
                key={lab.href}
                href={lab.href}
                className={`px-3 py-1.5 rounded-full font-mono text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap border ${
                  isActive
                    ? `${lab.activePill} shadow-sm`
                    : "border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-white dark:hover:bg-white/[0.05]"
                }`}
              >
                <LabIcon className={`w-3.5 h-3.5 ${isActive ? "" : lab.accentText}`} />
                <span>{lab.shortLabel}</span>
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right Controls */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {hasSoundToggle && (
            <button
              onClick={onToggleSound}
              className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-semibold transition-all cursor-pointer ${
                soundEnabled
                  ? soundActiveClass
                  : "bg-zinc-100 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.06] hover:text-zinc-900 dark:hover:text-white"
              }`}
            >
              {soundEnabled ? "SOUND ON" : "SOUND OFF"}
            </button>
          )}

          {onOpenHowItWorks && (
            <button
              onClick={onOpenHowItWorks}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 font-mono text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1.5"
            >
              <HelpCircleIcon className="w-3.5 h-3.5" />
              <span>GUIDE</span>
            </button>
          )}

          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="w-9 h-9 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-zinc-200 dark:border-white/[0.05] text-zinc-800 dark:text-yellow-400 flex items-center justify-center cursor-pointer transition-all active:scale-95 group"
            title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            <span className="transition-transform duration-500 group-hover:rotate-12 flex items-center justify-center">
              {isDarkMode ? <MoonIcon className="w-4 h-4" /> : <SunIcon className="w-4 h-4" />}
            </span>
          </button>

          <Link
            href="/"
            className="px-3.5 py-1.5 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] hover:bg-zinc-100 dark:hover:bg-white/[0.07] text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-all whitespace-nowrap"
          >
            ← Portfolio
          </Link>
        </div>

        {/* Tablet & Mobile Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          {hasSoundToggle && (
            <button
              onClick={onToggleSound}
              className={`px-2.5 h-9 rounded-xl border text-[10px] font-mono font-bold flex items-center justify-center cursor-pointer transition-all ${
                soundEnabled
                  ? soundActiveClass
                  : "bg-zinc-100 dark:bg-white/[0.03] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.06]"
              }`}
              aria-label={soundEnabled ? "Mute Sound" : "Enable Sound"}
            >
              {soundEnabled ? "SFX ON" : "MUTED"}
            </button>
          )}
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/[0.05] text-zinc-800 dark:text-yellow-400 flex items-center justify-center cursor-pointer"
            title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDarkMode ? <MoonIcon className="w-4 h-4" /> : <SunIcon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-white/[0.03] border border-zinc-200 dark:border-white/[0.05] text-zinc-700 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden px-4 pt-2 pb-5 border-t border-zinc-200 dark:border-white/[0.05] bg-white/95 dark:bg-[#050507]/95 backdrop-blur-xl flex flex-col gap-1.5 animate-fade-in">
          {onOpenHowItWorks && (
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenHowItWorks();
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 font-mono text-xs font-bold flex items-center gap-2 mb-1 cursor-pointer"
            >
              <HelpCircleIcon className="w-4 h-4" /> How It Works
            </button>
          )}
          {AI_LABS.map((lab) => {
            const isActive = pathname === lab.href;
            const LabIcon = lab.Icon;
            return (
              <Link
                key={lab.href}
                href={lab.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-3 py-2.5 rounded-xl font-mono text-xs font-bold flex items-center justify-between transition-colors ${
                  isActive
                    ? `${lab.activePill} border`
                    : `${lab.accentText} hover:bg-zinc-100 dark:hover:bg-white/[0.03]`
                }`}
              >
                <span className="flex items-center gap-2">
                  <LabIcon className="w-4 h-4" /> {lab.label}
                </span>
                <span className="text-[10px] text-zinc-400 font-normal hidden sm:inline">
                  {lab.description}
                </span>
              </Link>
            );
          })}
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="mt-1 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-white/[0.06] text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-mono text-xs font-bold"
          >
            ← Back to Portfolio
          </Link>
        </div>
      )}
    </header>
  );
}
