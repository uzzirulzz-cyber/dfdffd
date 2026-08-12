"use client";

import * as React from "react";
import { Check, Copy, User, Bot, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { getModel } from "@/lib/models";

export interface ChatMessageData {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  error?: boolean;
  pending?: boolean;
}

/** Lightweight markdown-ish renderer: code fences, inline code, bold, line breaks. */
function RichText({ text }: { text: string }) {
  const blocks = React.useMemo(() => parseBlocks(text), [text]);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed">
      {blocks.map((block, i) => {
        if (block.type === "code") {
          return (
            <pre
              key={i}
              className="overflow-x-auto rounded-xl border border-surface-border bg-black/40 p-3 text-[13px] leading-relaxed text-zinc-200"
            >
              {block.lang && (
                <div className="mb-2 text-[10px] uppercase tracking-wider text-zinc-500">
                  {block.lang}
                </div>
              )}
              <code className="font-mono whitespace-pre">{block.content}</code>
            </pre>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap break-words">
            {renderInline(block.content)}
          </p>
        );
      })}
    </div>
  );
}

type Block = { type: "text" | "code"; content: string; lang?: string };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  const fenceRe = /```(\w+)?\n?([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = fenceRe.exec(text)) !== null) {
    if (m.index > last) {
      blocks.push({ type: "text", content: text.slice(last, m.index) });
    }
    blocks.push({ type: "code", lang: m[1] || undefined, content: m[2] ?? "" });
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    blocks.push({ type: "text", content: text.slice(last) });
  }
  // Handle an unterminated opening fence (streaming case).
  const tailOpen = text.lastIndexOf("```");
  if (tailOpen >= last) {
    const after = text.slice(tailOpen + 3);
    if (!after.includes("```")) {
      blocks.pop();
      const before = text.slice(last, tailOpen);
      if (before) blocks.push({ type: "text", content: before });
      const nl = after.indexOf("\n");
      const lang = nl >= 0 ? after.slice(0, nl).trim() : undefined;
      const content = nl >= 0 ? after.slice(nl + 1) : "";
      blocks.push({ type: "code", lang: lang || undefined, content });
    }
  }
  return blocks.length > 0 ? blocks : [{ type: "text", content: text }];
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[13px] text-violet-200"
        >
          {tok.slice(1, -1)}
        </code>,
      );
    } else {
      nodes.push(
        <strong key={key++} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>,
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 gap-1.5 px-2 text-xs text-zinc-500 hover:bg-white/5 hover:text-zinc-300"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* ignore */
        }
      }}
    >
      {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

export function ChatMessage({ message }: { message: ChatMessageData }) {
  const isUser = message.role === "user";
  const isAssistant = message.role === "assistant";
  const modelInfo = message.model ? getModel(message.model) : null;

  return (
    <div
      className={cn(
        "group flex w-full gap-3 px-4 py-1 sm:gap-4 sm:px-6",
        isUser ? "flex-row-reverse" : "flex-row",
      )}
    >
      {/* Avatar — circular with colored ring (purple tint for user, neutral for assistant) */}
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full shadow-sm ring-2",
          isUser
            ? "bg-violet-500 text-white ring-violet-500/30"
            : "bg-surface text-zinc-300 ring-surface-border",
        )}
        aria-hidden
      >
        {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "flex min-w-0 max-w-[85%] flex-col gap-1 sm:max-w-[75%]",
          isUser ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "px-4 py-2.5 shadow-sm ring-1 ring-inset transition-colors",
            isUser
              ? "rounded-[18px] rounded-tr-sm bg-violet-600 text-white ring-violet-400/20"
              : message.error
                ? "rounded-[18px] rounded-tl-sm bg-red-500/10 text-red-300 ring-red-500/20"
                : "rounded-[18px] rounded-tl-sm bg-surface text-zinc-100 ring-surface-border",
          )}
        >
          {message.error ? (
            <div className="flex items-start gap-2 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span className="whitespace-pre-wrap">{message.content}</span>
            </div>
          ) : message.content.length === 0 && message.pending ? (
            <span className="inline-flex items-center gap-1 text-sm text-zinc-400">
              <span className="size-1.5 animate-pulse rounded-full bg-violet-400" />
              <span className="size-1.5 animate-pulse rounded-full bg-violet-400 [animation-delay:150ms]" />
              <span className="size-1.5 animate-pulse rounded-full bg-violet-400 [animation-delay:300ms]" />
            </span>
          ) : (
            <RichText text={message.content} />
          )}
        </div>

        {/* Meta row */}
        <div
          className={cn(
            "flex items-center gap-2 px-1 text-[11px] text-zinc-600 opacity-0 transition-opacity group-hover:opacity-100",
            isUser ? "flex-row-reverse" : "flex-row",
          )}
        >
          {modelInfo && (
            <span className="font-mono text-violet-400/80">{modelInfo.label}</span>
          )}
          {isAssistant && !message.error && message.content.length > 0 && (
            <CopyButton text={message.content} />
          )}
        </div>
      </div>
    </div>
  );
}
