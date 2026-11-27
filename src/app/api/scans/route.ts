import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { ensureCountryPacksSeeded, getDb } from "@/db";
import { scans } from "@/db/schema";
import {
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
} from "@/db/seedCountryPacks";
import {
  ALL_CAPABILITY_MARKETS,
  getCapabilitySummary,
  SingleScanRequestSchema,
} from "@/lib/capabilities/markets";
import { listWorkspaceJobs } from "@/lib/engine/jobRunner";
import { executeAndPersistLiveScan } from "@/lib/engine/runLiveScan";
import type { TargetPlatform } from "@/lib/harvester/countryHarvester";
import {
  canWriteWorkspace,
  checkRateLimit,
  extractClientRateKey,
  logSecurityAuditEvent,
  resolveWorkspaceSession,
  sanitizePublicError,
} from "@/lib/security/session";

function mapTierSummary(list: typeof TIER1_COUNTRY_LIST) {
  return list.map((c) => ({
    code: c.code,
    name: c.name,
    tier: c.tier,
    region: c.region,
    currency: c.currency,
    language: c.language,
  }));
}

export async function GET(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    const db = await getDb();
    await ensureCountryPacksSeeded(db);

    const [recentScans, jobs] = await Promise.all([
      db
        .select()
        .from(scans)
        .where(eq(scans.workspaceId, session.workspaceId))
        .orderBy(desc(scans.createdAt))
        .limit(30),
      listWorkspaceJobs(db, session.workspaceId, 15),
    ]);

    return NextResponse.json({
      scans: recentScans,
      jobs,
      workspace: {
        workspaceId: session.workspaceId,
        role: session.role,
      },
      capabilitySummary: getCapabilitySummary(),
      markets: ALL_CAPABILITY_MARKETS,
      tier1Countries: mapTierSummary(TIER1_COUNTRY_LIST),
      tier2Countries: mapTierSummary(TIER2_COUNTRY_LIST),
      tier3Countries: mapTierSummary(TIER3_COUNTRY_LIST),
      tier4Countries: mapTierSummary(TIER4_COUNTRY_LIST),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to load scans"),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    if (!canWriteWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Read-only client sessions cannot start scans" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = SingleScanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scan payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();
    const rate = await checkRateLimit({
      db,
      bucketKey: extractClientRateKey(request, "scans_post", session.workspaceId),
      maxRequests: 15,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many scan requests. Please wait a moment before starting another scan." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const headerKey = request.headers.get("idempotency-key")?.trim();
    const idempotencyKey = parsed.data.idempotencyKey || headerKey || undefined;

    const outcome = await executeAndPersistLiveScan({
      db,
      countryCode: parsed.data.countryCode,
      platforms: parsed.data.platforms as TargetPlatform[],
      customTopic: parsed.data.customTopic,
      targetCustomer: parsed.data.targetCustomer,
      objective: parsed.data.objective,
      workspaceId: session.workspaceId,
      userId: session.userId,
      idempotencyKey,
    });

    if (!outcome.deduplicated) {
      await logSecurityAuditEvent(db, {
        workspaceId: session.workspaceId,
        actorRole: session.role,
        action: "scan_executed",
        targetId: outcome.scanId,
        metadata: {
          countryCode: outcome.countryCode,
          status: outcome.status,
          totalCollected: outcome.totalCollected,
        },
      });
    }

    if (!outcome.ok) {
      return NextResponse.json(outcome, { status: 502 });
    }

    return NextResponse.json(outcome);
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to execute live country scan"),
      },
      { status: 500 }
    );
  }
}
