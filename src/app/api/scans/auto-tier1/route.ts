import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { COUNTRY_PACK_SEEDS, TIER1_COUNTRY_CODES } from "@/db/seedCountryPacks";
import { executeAndPersistLiveScan, type LiveScanOutcome } from "@/lib/engine/runLiveScan";
import type { TargetPlatform } from "@/lib/harvester/countryHarvester";

const AutoTier1Schema = z.object({
  countryCodes: z
    .array(z.string().transform((v) => v.trim().toUpperCase()))
    .min(1)
    .max(28)
    .optional(),
  platforms: z
    .array(z.enum(["Web / SaaS", "Android", "iOS"]))
    .min(1)
    .default(["Web / SaaS", "Android", "iOS"]),
  customTopic: z.string().max(120).optional(),
});

/**
 * POST /api/scans/auto-tier1
 * Automates live on-the-go problem discovery across selected Tier-1 & Tier-2 countries
 * sequentially/in controlled batches without any pre-calculated problem lists.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = AutoTier1Schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid auto-tier1 payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const requestedCodes =
      parsed.data.countryCodes && parsed.data.countryCodes.length > 0
        ? parsed.data.countryCodes.filter((c) => Boolean(COUNTRY_PACK_SEEDS[c]))
        : TIER1_COUNTRY_CODES.slice(0, 6);

    if (requestedCodes.length === 0) {
      return NextResponse.json(
        { error: "No valid Tier-1 country codes provided" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const results: LiveScanOutcome[] = [];

    // Run 2 countries per wave to keep live upstream API calls reliable and fast
    for (let i = 0; i < requestedCodes.length; i += 2) {
      const wave = requestedCodes.slice(i, i + 2);
      const waveResults = await Promise.all(
        wave.map((code) =>
          executeAndPersistLiveScan({
            db,
            countryCode: code,
            platforms: parsed.data.platforms as TargetPlatform[],
            customTopic: parsed.data.customTopic,
          })
        )
      );
      results.push(...waveResults);
    }

    const completedCount = results.filter((r) => r.ok).length;
    const totalLiveUrls = results.reduce((sum, r) => sum + r.totalCollected, 0);

    return NextResponse.json({
      ok: completedCount > 0,
      tier: 1,
      countriesAttempted: results.length,
      countriesCompleted: completedCount,
      totalLiveUrlsCollected: totalLiveUrls,
      results,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to run automated Tier-1 live scan batch",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
