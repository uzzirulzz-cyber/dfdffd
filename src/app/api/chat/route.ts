import { NextRequest } from "next/server";
import { createGatewayChatCompletion, getGatewayConfig } from "@/lib/gateway";
import { DEFAULT_MODEL_ID, getModel, synthesizeModelInfo } from "@/lib/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ChatRequestMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatRequestBody {
  model?: string;
  messages: ChatRequestMessage[];
  systemPrompt?: string;
  thinking?: boolean;
  stream?: boolean;
}

/**
 * Parses a raw SSE ReadableStream from the gateway (OpenAI-compatible
 * chat/completions with stream:true) and yields text deltas only.
 */
async function* parseSseStream(
  stream: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let idx: number;
      while ((idx = buffer.indexOf("\n\n")) !== -1) {
        const rawEvent = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);

        for (const line of rawEvent.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (payload === "[DONE]") return;
          if (!payload) continue;
          try {
            const json = JSON.parse(payload);
            const delta = json?.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta.length > 0) {
              yield delta;
            }
          } catch {
            // Ignore malformed keep-alive / partial chunks.
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: NextRequest) {
  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { messages, systemPrompt, thinking, stream } = body;

  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json({ error: "Messages array is required." }, { status: 400 });
  }

  const modelId = body.model?.trim() || DEFAULT_MODEL_ID;
  // Prefer known metadata, otherwise synthesize so any model your gateway
  // exposes (not just the ones hardcoded locally) still works end-to-end.
  const modelInfo = getModel(modelId) ?? synthesizeModelInfo(modelId);
  const useThinking = thinking === true && modelInfo.thinkingSupported;

  let config;
  try {
    config = getGatewayConfig();
  } catch (err) {
    console.error("[/api/chat] gateway not configured:", err);
    return Response.json(
      { error: "Gateway is not configured. Set GATEWAY_BASE_URL and GATEWAY_API_KEY in .env." },
      { status: 503 },
    );
  }

  const finalMessages: ChatRequestMessage[] = [];
  if (systemPrompt && systemPrompt.trim().length > 0) {
    finalMessages.push({ role: "system", content: systemPrompt.trim() });
  }
  for (const m of messages) {
    if (m && typeof m.content === "string") {
      finalMessages.push({ role: m.role, content: m.content });
    }
  }

  const wantsStream = stream !== false;

  let upstream: Response;
  try {
    upstream = await createGatewayChatCompletion(config, {
      model: modelId,
      messages: finalMessages,
      stream: wantsStream,
      thinking: { type: useThinking ? "enabled" : "disabled" },
    });
  } catch (err) {
    console.error("[/api/chat] gateway request failed:", err);
    return Response.json({ error: "Failed to reach the gateway." }, { status: 502 });
  }

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    console.error(`[/api/chat] gateway responded ${upstream.status}:`, text);
    return Response.json(
      { error: `Gateway error (${upstream.status}). ${text || ""}`.trim() },
      { status: 502 },
    );
  }

  // Non-streaming path: return full JSON.
  if (!wantsStream) {
    try {
      const result = await upstream.json();
      const content =
        result?.choices?.[0]?.message?.content ??
        result?.choices?.[0]?.delta?.content ??
        "";
      return Response.json({
        model: modelId,
        content: typeof content === "string" ? content : String(content ?? ""),
      });
    } catch (err) {
      console.error("[/api/chat] failed to parse non-stream response:", err);
      return Response.json({ error: "Malformed response from gateway." }, { status: 502 });
    }
  }

  // Streaming path: re-emit as our own SSE envelope.
  if (!upstream.body) {
    return Response.json({ error: "Gateway returned no stream body." }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const sse = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));

      send({ type: "start", model: modelId });

      try {
        for await (const chunk of parseSseStream(upstream.body!)) {
          send({ type: "delta", content: chunk });
        }
        send({ type: "done" });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Stream interrupted";
        send({ type: "error", error: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(sse, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

/** Simple health check + fallback model id list for the UI. */
export async function GET() {
  return Response.json({ ok: true, defaultModel: DEFAULT_MODEL_ID });
}
