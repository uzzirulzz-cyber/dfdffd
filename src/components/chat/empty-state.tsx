"use client";

import { MessageSquare, Zap, Eye, Brain, Code2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { MODELS } from "@/lib/models";

const SUGGESTIONS = [
  {
    icon: Code2,
    title: "Explain a code concept",
    prompt: "Explain what a closure is in JavaScript, with a practical example.",
    accent: "text-violet-400",
    glow: "group-hover:border-violet-500/40 group-hover:bg-violet-500/[0.06]",
  },
  {
    icon: Brain,
    title: "Reason through a problem",
    prompt:
      "I have 3 boxes. Box A is heavier than B. C is lighter than A but heavier than B. Order them.",
    accent: "text-amber-400",
    glow: "group-hover:border-amber-500/40 group-hover:bg-amber-500/[0.06]",
  },
  {
    icon: Zap,
    title: "Draft something fast",
    prompt: "Write a friendly 3-line out-of-office email for a developer on vacation.",
    accent: "text-emerald-400",
    glow: "group-hover:border-emerald-500/40 group-hover:bg-emerald-500/[0.06]",
  },
  {
    icon: Eye,
    title: "Pick a vision model",
    prompt: "Switch to GLM-4V-Plus above to ask questions about images.",
    accent: "text-rose-400",
    glow: "group-hover:border-rose-500/40 group-hover:bg-rose-500/[0.06]",
  },
];

interface EmptyStateProps {
  onPick: (prompt: string) => void;
  className?: string;
}

export function EmptyState({ onPick, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-2xl flex-col items-center gap-8 px-4 py-10 text-center sm:py-16",
        className,
      )}
    >
      <div className="flex size-16 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/10 shadow-lg shadow-violet-500/10">
        <MessageSquare className="size-8 text-violet-400" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
          Chat AI Agent
        </h1>
        <p className="mx-auto max-w-md text-sm text-zinc-400 sm:text-base">
          One dark, dashboard-style playground for every GLM model. Switch between
          fast, powerful, and vision models at the top — no more 404s from invalid
          model names.
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.title}
            type="button"
            onClick={() => onPick(s.prompt)}
            className={cn(
              "group flex items-start gap-3 rounded-2xl border border-surface-border bg-surface p-3.5 text-left shadow-sm transition-all",
              "hover:shadow-lg",
              s.glow,
            )}
          >
            <s.icon className={cn("mt-0.5 size-5 shrink-0", s.accent)} />
            <div className="min-w-0">
              <div className="text-sm font-medium text-zinc-100">{s.title}</div>
              <div className="mt-0.5 line-clamp-2 text-xs text-zinc-500">
                {s.prompt}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <span className="text-xs text-zinc-600">{MODELS.length} models available:</span>
        {MODELS.slice(0, 6).map((m) => (
          <span
            key={m.id}
            className="rounded-full border border-surface-border bg-surface/60 px-2 py-0.5 font-mono text-[10px] text-zinc-500"
          >
            {m.id}
          </span>
        ))}
        <span className="text-xs text-zinc-600">+{MODELS.length - 6} more</span>
      </div>
    </div>
  );
}
