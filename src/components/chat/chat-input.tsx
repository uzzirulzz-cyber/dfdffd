"use client";

import * as React from "react";
import { ArrowUp, Square, Settings2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { getModel } from "@/lib/models";

interface ChatInputProps {
  onSend: (text: string) => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
  modelId: string;
  thinking: boolean;
  onThinkingChange: (v: boolean) => void;
  systemPrompt: string;
  onSystemPromptChange: (v: string) => void;
}

export function ChatInput({
  onSend,
  onStop,
  isStreaming,
  disabled,
  modelId,
  thinking,
  onThinkingChange,
  systemPrompt,
  onSystemPromptChange,
}: ChatInputProps) {
  const [value, setValue] = React.useState("");
  const [showSettings, setShowSettings] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const modelInfo = getModel(modelId);
  const thinkingSupported = modelInfo.thinkingSupported;

  // Auto-resize the textarea up to a max height.
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  const submit = () => {
    const text = value.trim();
    if (!text || disabled || isStreaming) return;
    onSend(text);
    setValue("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-surface-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      {/* Collapsible settings row */}
      {showSettings && (
        <div className="border-b border-surface-border bg-surface-secondary/60 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                System prompt
              </Label>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                onClick={() => setShowSettings(false)}
              >
                <X className="size-3.5" /> Close
              </Button>
            </div>
            <Textarea
              value={systemPrompt}
              onChange={(e) => onSystemPromptChange(e.target.value)}
              placeholder="e.g. You are a concise, friendly senior engineer. Answer with code when possible."
              className="min-h-[72px] resize-y border-surface-border bg-surface text-sm text-zinc-100 placeholder:text-zinc-600 focus-visible:ring-violet-500/30"
            />
            <div className="flex flex-wrap items-center gap-4">
              <TooltipProvider>
                <div className="flex items-center gap-2">
                  <Switch
                    id="thinking"
                    checked={thinking && thinkingSupported}
                    disabled={!thinkingSupported}
                    onCheckedChange={onThinkingChange}
                    className="data-[state=checked]:bg-violet-600"
                  />
                  <Label
                    htmlFor="thinking"
                    className={cn(
                      "text-sm",
                      !thinkingSupported && "text-zinc-600",
                      thinkingSupported && "text-zinc-300",
                    )}
                  >
                    Thinking ({modelInfo.thinkingSupported ? "supported" : "not supported"})
                  </Label>
                </div>
              </TooltipProvider>
              <span className="text-xs text-zinc-500">
                Active model: <span className="font-medium text-violet-300">{modelInfo.label}</span>{" "}
                · {modelInfo.contextWindow} context
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main input row — pill-shaped, dark surface */}
      <div className="mx-auto w-full max-w-3xl px-4 py-3 sm:px-6 sm:py-4">
        <div
          className={cn(
            "relative flex items-end gap-2 rounded-3xl border bg-surface p-2 shadow-lg ring-1 ring-inset ring-surface-border transition-all",
            "focus-within:border-violet-500/50 focus-within:ring-2 focus-within:ring-violet-500/20",
            disabled && "opacity-60",
          )}
        >
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "size-9 shrink-0 rounded-2xl text-zinc-500",
                    "hover:bg-white/5 hover:text-zinc-200",
                    showSettings && "bg-violet-500/15 text-violet-300 hover:text-violet-200",
                  )}
                  onClick={() => setShowSettings((s) => !s)}
                  aria-label="Toggle settings"
                >
                  <Settings2 className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="border-surface-border bg-surface text-zinc-200">
                Settings & system prompt
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder={`Message ${modelInfo.label}…  (Enter to send, Shift+Enter for new line)`}
            className="min-h-[40px] flex-1 resize-none border-0 bg-transparent p-2 text-[15px] text-zinc-100 shadow-none placeholder:text-zinc-600 focus-visible:ring-0 focus-visible:ring-offset-0"
            disabled={disabled}
          />

          {isStreaming ? (
            <Button
              type="button"
              size="icon"
              onClick={onStop}
              className="size-9 shrink-0 rounded-2xl bg-zinc-700 text-white hover:bg-zinc-600"
              aria-label="Stop generating"
            >
              <Square className="size-4" fill="currentColor" />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              onClick={submit}
              disabled={!value.trim() || disabled}
              className="size-9 shrink-0 rounded-2xl bg-violet-600 text-white shadow-sm hover:bg-violet-500 disabled:opacity-30 disabled:hover:bg-violet-600"
              aria-label="Send message"
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
        <p className="mt-2 px-1 text-center text-[11px] text-zinc-600">
          AI outputs may be inaccurate. Verify important information.
        </p>
      </div>
    </div>
  );
}
