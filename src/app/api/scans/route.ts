import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { ensureCountryPacksSeeded, getDb } from "@/db";
import { scans } from "@/db/schema";
import {
  COUNTRY_PACK_SEEDS,
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
} from "@/db/seedCountryPacks";
import { executeAndPersistLiveScan } from "@/lib/engine/runLiveScan";
import type { TargetPlatform } from "@/lib/harvester/countryHarvester";

const CreateScanSchema = z.object({
  countryCode: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .refine((v) => /^[A-Z]{2,3}$/.test(v), {
      message: "countryCode must be a valid 2-letter market code",
    })
    .default("US"),
  platforms: z
    .array(z.enum(["Web / SaaS", "Android", "iOS"]))
    .min(1)
    .default(["Web / SaaS", "Android", "iOS"]),
  customTopic: z.string().max(120).optional(),
});

export async function GET() {
  try {
    const db = await getDb();
    await ensureCountryPacksSeeded(db);

    const recentScans = await db
      .select()
      .from(scans)
      .orderBy(desc(scans.createdAt))
      .limit(30);

    return NextResponse.json({
      scans: recentScans,
      tier1Countries: TIER1_COUNTRY_LIST.map((c) => ({
        code: c.code,
        name: c.name,
        tier: c.tier,
        region: c.region,
        currency: c.currency,
        language: c.language,
      })),
      tier2Countries: TIER2_COUNTRY_LIST.map((c) => ({
        code: c.code,
        name: c.name,
        tier: c.tier,
        region: c.region,
        currency: c.currency,
        language: c.language,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to load scans",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = CreateScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scan payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const outcome = await executeAndPersistLiveScan({
      db,
      countryCode: parsed.data.countryCode,
      platforms: parsed.data.platforms as TargetPlatform[],
      customTopic: parsed.data.customTopic,
    });

    if (!outcome.ok) {
      return NextResponse.json(outcome, { status: 502 });
    }

    return NextResponse.json(outcome);
  } catch (error) {
    return NextResponse.json(
      {
        error: "Failed to execute live country scan",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
