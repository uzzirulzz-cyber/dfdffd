"use client";

import * as React from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { FALLBACK_MODELS, TAG_STYLES, type ModelInfo } from "@/lib/models";

interface ModelSelectorProps {
  value: string;
  onChange: (id: string) => void;
  className?: string;
}

function ModelOption({ model }: { model: ModelInfo }) {
  return (
    <div className="flex w-full flex-col gap-1 py-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium leading-tight text-zinc-100">{model.label}</span>
        <span className="text-[10px] font-mono text-zinc-500">
          {model.contextWindow}
        </span>
      </div>
      <span className="text-xs text-zinc-400 leading-snug line-clamp-2">
        {model.description}
      </span>
      <div className="flex flex-wrap gap-1 pt-0.5">
        {model.tags.map((tag) => (
          <span
            key={tag}
            className={cn(
              "inline-flex items-center rounded border px-1 py-px text-[9px] font-medium uppercase tracking-wide",
              TAG_STYLES[tag].className,
            )}
          >
            {TAG_STYLES[tag].label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ModelSelector({ value, onChange, className }: ModelSelectorProps) {
  // Start with the static fallback so the UI is never empty, then swap in
  // the live list from the gateway once it loads.
  const [models, setModels] = React.useState<ModelInfo[]>(FALLBACK_MODELS);
  const [source, setSource] = React.useState<"fallback" | "gateway" | "loading">("loading");

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/models")
      .then((res) => res.json())
      .then((data: { source: "gateway" | "fallback"; models: ModelInfo[] }) => {
        if (cancelled) return;
        if (Array.isArray(data.models) && data.models.length > 0) {
          setModels(data.models);
        }
        setSource(data.source);
      })
      .catch(() => {
        if (!cancelled) setSource("fallback");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const current = models.find((m) => m.id === value) ?? models[0];

  // Group models by primary tag for easier browsing.
  const groups = React.useMemo(() => {
    const map = new Map<string, ModelInfo[]>();
    for (const m of models) {
      const key = m.vision ? "Vision models" : "Text models";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    return Array.from(map.entries());
  }, [models]);

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        className={cn(
          "h-10 gap-2 rounded-xl border-surface-border bg-surface/80 backdrop-blur",
          "px-3 font-medium text-zinc-100 shadow-sm transition-colors",
          "hover:bg-surface focus-visible:ring-violet-500/40",
          "data-[size=default]:h-10",
          className,
        )}
        aria-label="Select model"
      >
        <Sparkles className="size-4 text-violet-400 shrink-0" />
        <SelectValue asChild>
          <span className="flex items-center gap-2 truncate">
            <span className="truncate">{current.label}</span>
            <Badge
              variant="outline"
              className="hidden sm:inline-flex h-5 px-1.5 text-[10px] font-mono text-zinc-500 border-surface-border bg-transparent"
            >
              {current.contextWindow}
            </Badge>
          </span>
        </SelectValue>
        <ChevronDown className="size-4 opacity-50 shrink-0" />
      </SelectTrigger>
      <SelectContent
        className="max-w-[22rem] min-w-[18rem] rounded-2xl border-surface-border bg-popover/95 text-zinc-100 shadow-2xl backdrop-blur-xl"
        position="popper"
        sideOffset={6}
      >
        <div className="px-2 pb-1.5 pt-0.5 text-[10px] uppercase tracking-wider text-zinc-500">
          {source === "gateway"
            ? "Live from your gateway"
            : source === "loading"
              ? "Loading…"
              : "Fallback list (gateway unreachable)"}
        </div>
        {groups.map(([label, items]) => (
          <SelectGroup key={label}>
            <SelectLabel className="text-[11px] uppercase tracking-wider text-zinc-500">
              {label}
            </SelectLabel>
            {items.map((m) => (
              <SelectItem
                key={m.id}
                value={m.id}
                className="py-2.5 rounded-xl focus:bg-violet-500/10 focus:text-zinc-100 data-[highlighted]:bg-violet-500/10"
              >
                <span className="absolute right-2 top-1/2 -translate-y-1/2">
                  {value === m.id && (
                    <Check className="size-3.5 text-violet-400" />
                  )}
                </span>
                <ModelOption model={m} />
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
