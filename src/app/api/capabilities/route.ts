import { NextResponse } from "next/server";
import {
  ALL_CAPABILITY_MARKETS,
  getCapabilitySummary,
} from "@/lib/capabilities/markets";
import { resolveApiKeys } from "@/lib/engine/runLiveScan";

function isKeyPresent(val: string | undefined, minLen = 13): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length >= minLen &&
    !trimmed.startsWith("your_") &&
    !trimmed.includes("placeholder") &&
    !trimmed.includes("demo")
  );
}

export async function GET() {
  const keys = await resolveApiKeys();
  const summary = getCapabilitySummary({
    geminiConfigured: isKeyPresent(keys.geminiApiKey),
    serperConfigured: isKeyPresent(keys.serperApiKey),
    stripeConfigured: Boolean(
      keys.stripeSecretKey &&
        keys.stripeSecretKey.trim().startsWith("sk_") &&
        keys.stripeSecretKey.trim().length > 20 &&
        !keys.stripeSecretKey.includes("placeholder")
    ),
  });

  return NextResponse.json({
    summary,
    markets: ALL_CAPABILITY_MARKETS,
  });
}
