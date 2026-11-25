import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { executionTrackers } from "@/db/schema";

const UpsertTrackerSchema = z.object({
  scanId: z.string().min(1),
  candidateId: z.string().min(1),
  infraCostCents: z.number().int().min(0).default(0),
  adSpendCents: z.number().int().min(0).default(0),
  adClicks: z.number().int().min(0).default(0),
  usabilityUsersTested: z.number().int().min(0).max(50).default(0),
  usabilityUsersPassed: z.number().int().min(0).max(50).default(0),
  scopeLocked: z.boolean().default(false),
  euGdprHosted: z.boolean().default(false),
  privacyTosPublished: z.boolean().default(false),
  dataDeletionTested: z.boolean().default(false),
  nonAdvisoryDisclaimer: z.boolean().default(true),
  telemetryInstrumented: z.boolean().default(false),
  day7ActivationPct: z.number().int().min(0).max(100).default(0),
  medianTtfvHours: z.number().int().min(0).max(500).default(0),
  day30RetentionPct: z.number().int().min(0).max(100).default(0),
  depositToPaidPct: z.number().int().min(0).max(100).default(0),
  activePartnersCount: z.number().int().min(0).max(100).default(0),
  asoPageCvrPct: z.number().int().min(0).max(100).default(0),
  asoTrialToPaidPct: z.number().int().min(0).max(100).default(0),
});

/**
 * GET /api/execution?scanId=...
 * Returns saved Section 10 Paid Smoke-Test logs and Section 12 Phase 6 (Steps 12–14) trackers.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scanId = searchParams.get("scanId");
    if (!scanId) {
      return NextResponse.json({ error: "scanId is required" }, { status: 400 });
    }
    const db = await getDb();
    const rows = await db
      .select()
      .from(executionTrackers)
      .where(eq(executionTrackers.scanId, scanId));
    return NextResponse.json({ trackers: rows });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load execution trackers", details: String(error) },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/execution
 * Upserts Section 10 Paid Smoke Test + Section 12 Phase 6 Steps 12–14 tracker for a candidate.
 */
export async function PUT(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = UpsertTrackerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid execution tracker payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await getDb();
    const nowIso = new Date().toISOString();

    const [existing] = await db
      .select()
      .from(executionTrackers)
      .where(eq(executionTrackers.candidateId, d.candidateId))
      .limit(1);

    if (existing) {
      await db
        .update(executionTrackers)
        .set({
          infraCostCents: d.infraCostCents,
          adSpendCents: d.adSpendCents,
          adClicks: d.adClicks,
          usabilityUsersTested: d.usabilityUsersTested,
          usabilityUsersPassed: Math.min(d.usabilityUsersPassed, d.usabilityUsersTested),
          scopeLocked: d.scopeLocked,
          euGdprHosted: d.euGdprHosted,
          privacyTosPublished: d.privacyTosPublished,
          dataDeletionTested: d.dataDeletionTested,
          nonAdvisoryDisclaimer: d.nonAdvisoryDisclaimer,
          telemetryInstrumented: d.telemetryInstrumented,
          day7ActivationPct: d.day7ActivationPct,
          medianTtfvHours: d.medianTtfvHours,
          day30RetentionPct: d.day30RetentionPct,
          depositToPaidPct: d.depositToPaidPct,
          activePartnersCount: d.activePartnersCount,
          asoPageCvrPct: d.asoPageCvrPct,
          asoTrialToPaidPct: d.asoTrialToPaidPct,
          updatedAt: nowIso,
        })
        .where(eq(executionTrackers.candidateId, d.candidateId));
    } else {
      await db.insert(executionTrackers).values({
        id: `exec_${crypto.randomUUID().slice(0, 10)}`,
        scanId: d.scanId,
        candidateId: d.candidateId,
        infraCostCents: d.infraCostCents,
        adSpendCents: d.adSpendCents,
        adClicks: d.adClicks,
        usabilityUsersTested: d.usabilityUsersTested,
        usabilityUsersPassed: Math.min(d.usabilityUsersPassed, d.usabilityUsersTested),
        scopeLocked: d.scopeLocked,
        euGdprHosted: d.euGdprHosted,
        privacyTosPublished: d.privacyTosPublished,
        dataDeletionTested: d.dataDeletionTested,
        nonAdvisoryDisclaimer: d.nonAdvisoryDisclaimer,
        telemetryInstrumented: d.telemetryInstrumented,
        day7ActivationPct: d.day7ActivationPct,
        medianTtfvHours: d.medianTtfvHours,
        day30RetentionPct: d.day30RetentionPct,
        depositToPaidPct: d.depositToPaidPct,
        activePartnersCount: d.activePartnersCount,
        asoPageCvrPct: d.asoPageCvrPct,
        asoTrialToPaidPct: d.asoTrialToPaidPct,
        updatedAt: nowIso,
      });
    }

    const [saved] = await db
      .select()
      .from(executionTrackers)
      .where(eq(executionTrackers.candidateId, d.candidateId))
      .limit(1);

    return NextResponse.json({ tracker: saved });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to save execution tracker", details: String(error) },
      { status: 500 }
    );
  }
}
