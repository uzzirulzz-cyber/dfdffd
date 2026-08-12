/**
 * Client for the OpenAI-compatible LLM gateway configured via env vars.
 *
 * Works with New API / One-API style gateways (and anything else exposing
 * the standard /v1/chat/completions + /v1/models surface). Base URL and
 * key are read from the server-only env vars below — never exposed to
 * the client.
 */

export interface GatewayConfig {
  baseUrl: string;
  apiKey: string;
}

export class GatewayConfigError extends Error {}

export function getGatewayConfig(): GatewayConfig {
  const baseUrl = process.env.GATEWAY_BASE_URL?.trim();
  const apiKey = process.env.GATEWAY_API_KEY?.trim();

  if (!baseUrl || !apiKey) {
    throw new GatewayConfigError(
      "GATEWAY_BASE_URL and GATEWAY_API_KEY must be set in .env",
    );
  }

  // Strip any trailing slash so we can safely template `${baseUrl}/v1/...`.
  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

export interface RawGatewayModel {
  id: string;
  object?: string;
  owned_by?: string;
}

/**
 * Fetches the list of model ids this token actually has access to.
 * Returns raw ids only — the caller is responsible for enriching them
 * with display metadata via synthesizeModelInfo().
 */
export async function fetchGatewayModelIds(config: GatewayConfig): Promise<string[]> {
  const res = await fetch(`${config.baseUrl}/v1/models`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
    },
    // Model lists change rarely; avoid hammering the gateway on every render.
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    throw new Error(`Gateway /v1/models responded ${res.status}`);
  }

  const json = (await res.json()) as { data?: RawGatewayModel[] };
  const data = Array.isArray(json?.data) ? json.data : [];
  const ids = data.map((m) => m.id).filter((id): id is string => typeof id === "string");

  if (ids.length === 0) {
    throw new Error("Gateway /v1/models returned no usable models");
  }

  return ids;
}

export interface GatewayChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GatewayChatCompletionBody {
  model: string;
  messages: GatewayChatMessage[];
  stream: boolean;
  thinking?: { type: "enabled" | "disabled" };
}

/**
 * Proxies a chat completion request to the gateway and returns the raw
 * fetch Response so the caller can either read it as JSON (non-streaming)
 * or pipe the body straight through as SSE (streaming).
 */
export async function createGatewayChatCompletion(
  config: GatewayConfig,
  body: GatewayChatCompletionBody,
): Promise<Response> {
  return fetch(`${config.baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
