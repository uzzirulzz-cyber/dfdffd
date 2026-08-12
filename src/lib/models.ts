/**
 * Model catalog.
 *
 * This app now sources its model list dynamically at runtime from the
 * configured gateway (GET {GATEWAY_BASE_URL}/v1/models), so the dropdown
 * always reflects whatever models are actually enabled on your token
 * instead of a hardcoded list that goes stale.
 *
 * FALLBACK_MODELS below is only used if the gateway is unreachable or
 * returns nothing usable, and also supplies the rich display metadata
 * (description, tags, context window) for any known GLM model ids that
 * come back from the gateway.
 */

export interface ModelInfo {
  id: string;
  label: string;
  description: string;
  contextWindow: string;
  tags: ModelTag[];
  vision: boolean;
  thinkingSupported: boolean;
}

export type ModelTag = "fast" | "balanced" | "powerful" | "long-context" | "vision" | "reasoning";

export const FALLBACK_MODELS: ModelInfo[] = [
  {
    id: "glm-4.6",
    label: "GLM-4.6",
    description: "Latest generation. Best overall quality for reasoning, coding, and writing.",
    contextWindow: "128K",
    tags: ["powerful", "balanced"],
    vision: false,
    thinkingSupported: true,
  },
  {
    id: "glm-4.5",
    label: "GLM-4.5",
    description: "High-quality general purpose model with strong instruction following.",
    contextWindow: "128K",
    tags: ["balanced"],
    vision: false,
    thinkingSupported: true,
  },
  {
    id: "glm-4-plus",
    label: "GLM-4-Plus",
    description: "Enhanced flagship for complex tasks and long-form generation.",
    contextWindow: "128K",
    tags: ["powerful"],
    vision: false,
    thinkingSupported: true,
  },
  {
    id: "glm-4",
    label: "GLM-4",
    description: "Standard model. Reliable for everyday tasks.",
    contextWindow: "128K",
    tags: ["balanced"],
    vision: false,
    thinkingSupported: false,
  },
  {
    id: "glm-4-flash",
    label: "GLM-4-Flash",
    description: "Fast and economical. Great default for quick replies.",
    contextWindow: "128K",
    tags: ["fast"],
    vision: false,
    thinkingSupported: false,
  },
  {
    id: "glm-4-flashx",
    label: "GLM-4-FlashX",
    description: "Fastest model. Lowest latency, ideal for high-volume chat.",
    contextWindow: "128K",
    tags: ["fast"],
    vision: false,
    thinkingSupported: false,
  },
  {
    id: "glm-4-long",
    label: "GLM-4-Long",
    description: "Extended context window for very long documents and conversations.",
    contextWindow: "1M",
    tags: ["long-context"],
    vision: false,
    thinkingSupported: false,
  },
  {
    id: "glm-4v-plus",
    label: "GLM-4V-Plus",
    description: "Vision-capable model. Understands images alongside text.",
    contextWindow: "8K",
    tags: ["vision", "powerful"],
    vision: true,
    thinkingSupported: true,
  },
  {
    id: "glm-4v",
    label: "GLM-4V",
    description: "Standard vision model for image understanding.",
    contextWindow: "2K",
    tags: ["vision"],
    vision: true,
    thinkingSupported: false,
  },
  {
    id: "glm-4v-flash",
    label: "GLM-4V-Flash",
    description: "Fast vision model for quick image Q&A.",
    contextWindow: "2K",
    tags: ["vision", "fast"],
    vision: true,
    thinkingSupported: false,
  },
];

export const DEFAULT_MODEL_ID = "glm-4.6";

/** Back-compat alias — some older code/imports may still reference MODELS. */
export const MODELS = FALLBACK_MODELS;

export function getModel(id: string, catalog: ModelInfo[] = FALLBACK_MODELS): ModelInfo {
  return catalog.find((m) => m.id === id) ?? catalog[0];
}

/**
 * Turns a bare model id string (as returned by GET /v1/models, which only
 * gives back an id) into a displayable ModelInfo. If we already have rich
 * metadata for that id in FALLBACK_MODELS, reuse it. Otherwise synthesize
 * reasonable defaults from the id itself so unknown/new models still show
 * up in the picker instead of being dropped.
 */
export function synthesizeModelInfo(id: string): ModelInfo {
  const known = FALLBACK_MODELS.find((m) => m.id === id);
  if (known) return known;

  const lower = id.toLowerCase();
  const vision = /(vision|-v-|v-plus|v-flash|4v)/.test(lower);
  const isFlash = /flash/.test(lower);
  const isLong = /long/.test(lower);
  const isPlus = /plus/.test(lower);

  const tags: ModelTag[] = [];
  if (isFlash) tags.push("fast");
  if (isLong) tags.push("long-context");
  if (vision) tags.push("vision");
  if (isPlus) tags.push("powerful");
  if (tags.length === 0) tags.push("balanced");

  return {
    id,
    label: id.toUpperCase(),
    description: "Available on your gateway. No local description on file yet.",
    contextWindow: isLong ? "1M" : "128K",
    tags,
    vision,
    thinkingSupported: false,
  };
}

export const TAG_STYLES: Record<ModelTag, { label: string; className: string }> = {
  fast: { label: "Fast", className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25" },
  balanced: { label: "Balanced", className: "bg-violet-500/15 text-violet-300 border-violet-500/25" },
  powerful: { label: "Powerful", className: "bg-amber-500/15 text-amber-300 border-amber-500/25" },
  "long-context": { label: "Long context", className: "bg-cyan-500/15 text-cyan-300 border-cyan-500/25" },
  vision: { label: "Vision", className: "bg-rose-500/15 text-rose-300 border-rose-500/25" },
  reasoning: { label: "Reasoning", className: "bg-teal-500/15 text-teal-300 border-teal-500/25" },
};
