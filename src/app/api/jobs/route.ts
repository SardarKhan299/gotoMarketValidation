import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { BatchScanJobRequestSchema } from "@/lib/capabilities/markets";
import {
  createOrReuseScanJob,
  listWorkspaceJobs,
} from "@/lib/engine/jobRunner";
import type { TargetPlatform } from "@/lib/harvester/countryHarvester";
import {
  canWriteWorkspace,
  checkRateLimit,
  extractClientRateKey,
  resolveWorkspaceSession,
  sanitizePublicError,
} from "@/lib/security/session";

export async function GET(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    const db = await getDb();
    const jobs = await listWorkspaceJobs(db, session.workspaceId, 25);
    return NextResponse.json({ jobs });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to list research jobs") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    if (!canWriteWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Read-only client sessions cannot start research jobs" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = BatchScanJobRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid research job request",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const db = await getDb();
    const rate = await checkRateLimit({
      db,
      bucketKey: extractClientRateKey(request, "jobs_create", session.workspaceId),
      maxRequests: 20,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit exceeded for research job creation. Please wait shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const headerKey = request.headers.get("idempotency-key")?.trim();
    const idempotencyKey = parsed.data.idempotencyKey || headerKey || undefined;

    const created = await createOrReuseScanJob({
      db,
      session,
      countryCodes: parsed.data.countryCodes,
      platforms: parsed.data.platforms as TargetPlatform[],
      customTopic: parsed.data.customTopic,
      targetCustomer: parsed.data.targetCustomer,
      objective: parsed.data.objective,
      idempotencyKey,
    });

    return NextResponse.json(created, { status: created.deduplicated ? 200 : 201 });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to create research job") },
      { status: 500 }
    );
  }
}
