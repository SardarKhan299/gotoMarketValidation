import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { TIER1_COUNTRY_CODES } from "@/db/seedCountryPacks";
import {
  BatchScanJobRequestSchema,
  INPUT_CONSTRAINTS,
  isSupportedCountryCode,
  SUPPORTED_PLATFORMS,
} from "@/lib/capabilities/markets";
import {
  createOrReuseScanJob,
  executeNextScanJobStep,
} from "@/lib/engine/jobRunner";
import type { LiveScanOutcome } from "@/lib/engine/runLiveScan";
import {
  isCloudflareWorkersRuntime,
} from "@/lib/harvester/workersFetch";
import type { TargetPlatform } from "@/lib/harvester/countryHarvester";
import {
  canWriteWorkspace,
  checkRateLimit,
  extractClientRateKey,
  resolveWorkspaceSession,
  sanitizePublicError,
} from "@/lib/security/session";

const AutoBatchCompatibleSchema = z.object({
  countryCodes: z
    .array(
      z
        .string()
        .transform((v) => v.trim().toUpperCase())
        .refine((c) => isSupportedCountryCode(c), {
          message: "Unsupported country code in batch",
        })
    )
    .min(1)
    .max(INPUT_CONSTRAINTS.maxBatchCountries)
    .optional(),
  platforms: z
    .array(z.enum(SUPPORTED_PLATFORMS))
    .min(1)
    .default(["Web / SaaS", "Android", "iOS"]),
  customTopic: z.string().trim().max(INPUT_CONSTRAINTS.maxTopicLength).optional(),
  targetCustomer: z.string().trim().max(INPUT_CONSTRAINTS.maxCustomerLength).optional(),
  objective: z.string().trim().max(INPUT_CONSTRAINTS.maxObjectiveLength).optional(),
  idempotencyKey: z.string().trim().min(4).max(INPUT_CONSTRAINTS.maxIdempotencyKeyLength).optional(),
});

/**
 * POST /api/scans/auto-tier1
 * Durable batch scan entry point. Creates a persisted `scan_jobs` record in D1 and
 * executes at most 1 country synchronously when running inside Cloudflare Workers
 * (respecting the 50-subrequest Worker invocation ceiling), returning `job` + `hasMoreQueued`
 * so the caller or background step runner can advance remaining countries safely.
 */
export async function POST(request: Request) {
  try {
    const session = await resolveWorkspaceSession(request);
    if (!canWriteWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Read-only client sessions cannot start batch research" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = AutoBatchCompatibleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid batch scan payload", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const requestedCodes =
      parsed.data.countryCodes && parsed.data.countryCodes.length > 0
        ? Array.from(new Set(parsed.data.countryCodes))
        : TIER1_COUNTRY_CODES.slice(0, 6);

    const validatedJob = BatchScanJobRequestSchema.parse({
      countryCodes: requestedCodes,
      platforms: parsed.data.platforms,
      customTopic: parsed.data.customTopic,
      targetCustomer: parsed.data.targetCustomer,
      objective: parsed.data.objective,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    const db = await getDb();
    const rate = await checkRateLimit({
      db,
      bucketKey: extractClientRateKey(request, "auto_batch", session.workspaceId),
      maxRequests: 10,
      windowMs: 60_000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Batch scan rate limit exceeded. Please wait before submitting another batch." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const jobBundle = await createOrReuseScanJob({
      db,
      session,
      countryCodes: validatedJob.countryCodes,
      platforms: validatedJob.platforms as TargetPlatform[],
      customTopic: validatedJob.customTopic,
      targetCustomer: validatedJob.targetCustomer,
      objective: validatedJob.objective,
      idempotencyKey: validatedJob.idempotencyKey,
    });

    const maxSyncSteps = isCloudflareWorkersRuntime() ? 1 : Math.min(2, validatedJob.countryCodes.length);
    const results: LiveScanOutcome[] = [];
    let latestState = jobBundle;
    let hasMoreQueued = latestState.items.some((i) => i.status === "queued");

    for (let step = 0; step < maxSyncSteps && hasMoreQueued; step++) {
      const stepRes = await executeNextScanJobStep({
        db,
        jobId: jobBundle.job.id,
        session,
      });
      latestState = stepRes.state;
      hasMoreQueued = stepRes.hasMoreQueued;
      if (stepRes.stepOutcome) {
        results.push(stepRes.stepOutcome);
      }
    }

    const completedCount = latestState.items.filter(
      (r) => r.status === "completed" || r.status === "completed_with_errors"
    ).length;
    const totalLiveUrls = latestState.items.reduce((sum, r) => sum + r.totalCollected, 0);

    return NextResponse.json({
      ok: completedCount > 0 || hasMoreQueued,
      jobId: latestState.job.id,
      jobStatus: latestState.job.status,
      hasMoreQueued,
      countriesAttempted: latestState.items.filter((i) => i.attemptCount > 0).length,
      countriesTotal: latestState.job.totalCountries,
      countriesCompleted: completedCount,
      totalLiveUrlsCollected: totalLiveUrls,
      job: latestState.job,
      items: latestState.items,
      results,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: sanitizePublicError(error, "Failed to run batch research job"),
      },
      { status: 500 }
    );
  }
}
