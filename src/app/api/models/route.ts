import { NextResponse } from "next/server";
import { fetchGatewayModelIds, getGatewayConfig } from "@/lib/gateway";
import { FALLBACK_MODELS, synthesizeModelInfo, type ModelInfo } from "@/lib/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/models
 *
 * Returns the model catalog to power the picker in the UI. Tries the
 * gateway first (so the list always matches what your token can actually
 * use); falls back to the static catalog if the gateway call fails for
 * any reason (misconfigured env, network issue, gateway down, etc.).
 */
export async function GET() {
  try {
    const config = getGatewayConfig();
    const ids = await fetchGatewayModelIds(config);
    const models: ModelInfo[] = ids.map(synthesizeModelInfo);
    return NextResponse.json({ source: "gateway", models });
  } catch (err) {
    console.error("[/api/models] falling back to static catalog:", err);
    return NextResponse.json({ source: "fallback", models: FALLBACK_MODELS });
  }
}
