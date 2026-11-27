import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { executionTrackers, scans } from "@/db/schema";
import {
  resolveWorkspaceSession,
  sanitizePublicError,
  verifyScanAccess,
} from "@/lib/security/session";

const UpsertTrackerSchema = z.object({
  scanId: z.string().min(1).max(80),
  candidateId: z.string().min(1).max(100),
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

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scanId = searchParams.get("scanId");
    const shareToken =
      searchParams.get("share") || request.headers.get("x-share-token");

    if (!scanId) {
      return NextResponse.json({ error: "scanId is required" }, { status: 400 });
    }

    const session = await resolveWorkspaceSession(request);
    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    const access = await verifyScanAccess({
      db,
      scan,
      session,
      shareToken,
      requireWrite: false,
    });
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason || "Forbidden" },
        { status: 403 }
      );
    }

    const rows = await db
      .select()
      .from(executionTrackers)
      .where(eq(executionTrackers.scanId, scanId));
    return NextResponse.json({ trackers: rows });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to load execution trackers") },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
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
    const [scan] = await db.select().from(scans).where(eq(scans.id, d.scanId)).limit(1);
    if (!scan) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    const access = await verifyScanAccess({
      db,
      scan,
      session,
      requireWrite: true,
    });
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.reason || "Forbidden: cannot modify execution trackers" },
        { status: 403 }
      );
    }

    const nowIso = new Date().toISOString();
    const [existing] = await db
      .select()
      .from(executionTrackers)
      .where(eq(executionTrackers.candidateId, d.candidateId))
      .limit(1);

    const payload = {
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
    };

    if (existing) {
      await db
        .update(executionTrackers)
        .set(payload)
        .where(eq(executionTrackers.candidateId, d.candidateId));
    } else {
      await db.insert(executionTrackers).values({
        id: `exec_${crypto.randomUUID().slice(0, 10)}`,
        scanId: d.scanId,
        candidateId: d.candidateId,
        ...payload,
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
      { error: sanitizePublicError(error, "Failed to save execution tracker") },
      { status: 500 }
    );
  }
}
