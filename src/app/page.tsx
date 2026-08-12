"use client";

import * as React from "react";
import { Eraser, Github, RefreshCw } from "lucide-react";
import { ModelSelector } from "@/components/chat/model-selector";
import { ChatMessage, type ChatMessageData } from "@/components/chat/chat-message";
import { ChatInput } from "@/components/chat/chat-input";
import { EmptyState } from "@/components/chat/empty-state";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { DEFAULT_MODEL_ID } from "@/lib/models";

interface StreamEvent {
  type: "start" | "delta" | "done" | "error";
  model?: string;
  content?: string;
  error?: string;
}

const STORAGE_KEY = "zai-multimodel-chat-state-v1";

interface PersistedState {
  modelId: string;
  systemPrompt: string;
  thinking: boolean;
  messages: ChatMessageData[];
}

function loadState(): PersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      modelId: parsed.modelId || DEFAULT_MODEL_ID,
      systemPrompt: parsed.systemPrompt || "",
      thinking: parsed.thinking ?? false,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return null;
  }
}

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export default function Home() {
  const [modelId, setModelId] = React.useState(DEFAULT_MODEL_ID);
  const [systemPrompt, setSystemPrompt] = React.useState("");
  const [thinking, setThinking] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessageData[]>([]);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [hydrated, setHydrated] = React.useState(false);

  const abortRef = React.useRef<AbortController | null>(null);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  // Hydrate from localStorage once on mount.
  React.useEffect(() => {
    const s = loadState();
    if (s) {
      setModelId(s.modelId);
      setSystemPrompt(s.systemPrompt);
      setThinking(s.thinking);
      setMessages(s.messages);
    }
    setHydrated(true);
  }, []);

  // Persist state on change (after hydration to avoid clobbering).
  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ modelId, systemPrompt, thinking, messages } satisfies PersistedState),
      );
    } catch {
      /* ignore quota errors */
    }
  }, [hydrated, modelId, systemPrompt, thinking, messages]);

  // Auto-scroll to bottom on new content.
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const stop = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    // Finalize the pending assistant message if it has no content.
    setMessages((prev) =>
      prev.map((m) =>
        m.pending
          ? m.content.length === 0
            ? { ...m, pending: false, content: "_(stopped)_", error: true }
            : { ...m, pending: false }
          : m,
      ),
    );
  }, []);

  const send = React.useCallback(
    async (text: string) => {
      if (isStreaming) return;
      const userMsg: ChatMessageData = {
        id: uid(),
        role: "user",
        content: text,
      };
      const assistantId = uid();
      const assistantMsg: ChatMessageData = {
        id: assistantId,
        role: "assistant",
        content: "",
        model: modelId,
        pending: true,
      };

      // Build the message history to send (exclude the empty pending placeholder).
      const history = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            model: modelId,
            messages: history,
            systemPrompt,
            thinking,
            stream: true,
          }),
        });

        if (!res.ok) {
          let errMsg = `Request failed (HTTP ${res.status})`;
          try {
            const j = (await res.json()) as { error?: string };
            if (j?.error) errMsg = j.error;
          } catch {
            /* ignore */
          }
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, pending: false, error: true, content: errMsg }
                : m,
            ),
          );
          return;
        }

        if (!res.body) {
          // Non-streaming JSON fallback.
          const j = (await res.json()) as { content?: string; error?: string };
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    pending: false,
                    content: j.error ? j.error : (j.content ?? ""),
                    error: Boolean(j.error),
                  }
                : m,
            ),
          );
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let acc = "";

        const flushEvents = () => {
          let idx: number;
          while ((idx = buffer.indexOf("\n\n")) !== -1) {
            const raw = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            for (const line of raw.split("\n")) {
              const t = line.trim();
              if (!t.startsWith("data:")) continue;
              const payload = t.slice(5).trim();
              if (!payload) continue;
              let evt: StreamEvent;
              try {
                evt = JSON.parse(payload) as StreamEvent;
              } catch {
                continue;
              }
              if (evt.type === "delta" && evt.content) {
                acc += evt.content;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, content: acc } : m,
                  ),
                );
              } else if (evt.type === "error" && evt.error) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, pending: false, error: true, content: evt.error! }
                      : m,
                  ),
                );
              }
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          flushEvents();
        }
        if (buffer) flushEvents();

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  pending: false,
                  content: acc.length > 0 ? acc : "_(no response received)_",
                  error: acc.length === 0,
                }
              : m,
          ),
        );
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          // handled by stop()
          return;
        }
        const msg = err instanceof Error ? err.message : "Network error";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, pending: false, error: true, content: msg }
              : m,
          ),
        );
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [isStreaming, messages, modelId, systemPrompt, thinking],
  );

  const clearAll = () => {
    if (isStreaming) stop();
    setMessages([]);
  };

  const regenerate = () => {
    if (isStreaming || messages.length === 0) return;
    // Drop the last assistant message and re-send the last user message.
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const realIdx = messages.length - 1 - lastUserIdx;
    const lastUser = messages[realIdx];
    const trimmed = messages.slice(0, realIdx);
    setMessages(trimmed);
    // Defer so state updates before send() reads it.
    setTimeout(() => send(lastUser.content), 0);
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-background">
      {/* Ambient purple glow — gives the dashboard depth like the Dribbble shot */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[420px] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(124,58,237,0.18),transparent_70%)]"
      />

      {/* Header (sticky) */}
      <header className="relative z-20 border-b border-surface-border bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-lg shadow-violet-500/25">
              <svg
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className="hidden flex-col leading-tight sm:flex">
              <span className="text-sm font-semibold text-zinc-50">Chat AI Agent</span>
              <span className="text-[11px] text-zinc-500">Multi-Model · Powered by Z.ai GLM</span>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <ModelSelector value={modelId} onChange={setModelId} />

            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-xl text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    onClick={regenerate}
                    disabled={!hasMessages || isStreaming}
                    aria-label="Regenerate last response"
                  >
                    <RefreshCw className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="border-surface-border bg-surface text-zinc-200">
                  Regenerate
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-xl text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    onClick={clearAll}
                    disabled={!hasMessages}
                    aria-label="Clear conversation"
                  >
                    <Eraser className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="border-surface-border bg-surface text-zinc-200">
                  Clear conversation
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <a
                    href="https://z.ai"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex size-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100"
                    aria-label="Z.ai"
                  >
                    <Github className="size-4" />
                  </a>
                </TooltipTrigger>
                <TooltipContent className="border-surface-border bg-surface text-zinc-200">
                  Z.ai
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </header>

      {/* Message area (scrollable, fills remaining space) */}
      <div
        ref={scrollRef}
        className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden scroll-smooth"
      >
        {hasMessages ? (
          <div className="mx-auto w-full max-w-3xl py-5 sm:py-8">
            <div className="flex flex-col gap-5">
              {messages.map((m) => (
                <ChatMessage key={m.id} message={m} />
              ))}
            </div>
          </div>
        ) : (
          <EmptyState onPick={(p) => send(p)} />
        )}
      </div>

      {/* Input (sticky at bottom) */}
      <ChatInput
        onSend={send}
        onStop={stop}
        isStreaming={isStreaming}
        modelId={modelId}
        thinking={thinking}
        onThinkingChange={setThinking}
        systemPrompt={systemPrompt}
        onSystemPromptChange={setSystemPrompt}
      />
    </div>
  );
}
