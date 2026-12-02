import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  scanJobItems,
  scanJobs,
  type ScanJobItemRow,
  type ScanJobRow,
  type ScanStatusValue,
} from "@/db/schema";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import {
  executeAndPersistLiveScan,
  type ExecuteLiveScanOptions,
  type LiveScanOutcome,
} from "@/lib/engine/runLiveScan";
import type { TargetPlatform } from "@/lib/harvester/countryHarvester";
import {
  canWriteWorkspace,
  logSecurityAuditEvent,
  sanitizePublicError,
  type WorkspaceSession,
} from "@/lib/security/session";

export const ALLOWED_JOB_TRANSITIONS: Record<ScanStatusValue, readonly ScanStatusValue[]> = {
  queued: ["running", "cancelled", "failed", "completed", "completed_with_errors"],
  running: ["completed", "completed_with_errors", "failed", "cancelled"],
  completed: [],
  completed_with_errors: ["running", "queued"],
  failed: ["running", "queued", "cancelled"],
  cancelled: ["running", "queued"],
};

export function isValidJobStatusTransition(
  from: ScanStatusValue,
  to: ScanStatusValue
): boolean {
  if (from === to) return true;
  return ALLOWED_JOB_TRANSITIONS[from].includes(to);
}

export function assertValidJobStatusTransition(
  from: ScanStatusValue,
  to: ScanStatusValue
): void {
  if (!isValidJobStatusTransition(from, to)) {
    throw new Error(`Invalid job state transition: ${from} -> ${to}`);
  }
}

const STALE_ITEM_LOCK_MS = 90_000;

export interface ScanJobWithItems {
  job: ScanJobRow;
  items: ScanJobItemRow[];
  deduplicated?: boolean;
}

export async function getScanJobWithItems(
  db: AppDb,
  jobId: string,
  session?: WorkspaceSession
): Promise<ScanJobWithItems | null> {
  const [job] = await db
    .select()
    .from(scanJobs)
    .where(eq(scanJobs.id, jobId))
    .limit(1);

  if (!job) return null;
  if (session && job.workspaceId !== session.workspaceId) {
    throw new Error("FORBIDDEN_WORKSPACE");
  }

  const items = await db
    .select()
    .from(scanJobItems)
    .where(eq(scanJobItems.jobId, job.id))
    .orderBy(asc(scanJobItems.id));

  return { job, items };
}

export async function listWorkspaceJobs(
  db: AppDb,
  workspaceId: string,
  limit = 20
): Promise<ScanJobRow[]> {
  return db
    .select()
    .from(scanJobs)
    .where(eq(scanJobs.workspaceId, workspaceId))
    .orderBy(desc(scanJobs.createdAt))
    .limit(Math.min(50, Math.max(1, limit)));
}

export async function createOrReuseScanJob(options: {
  db: AppDb;
  session: WorkspaceSession;
  countryCodes: string[];
  platforms: TargetPlatform[];
  customTopic?: string;
  targetCustomer?: string;
  objective?: string;
  idempotencyKey?: string;
}): Promise<ScanJobWithItems> {
  if (!canWriteWorkspace(options.session.role)) {
    throw new Error("FORBIDDEN_READ_ONLY");
  }

  if (options.idempotencyKey) {
    const [existingJob] = await options.db
      .select()
      .from(scanJobs)
      .where(
        and(
          eq(scanJobs.workspaceId, options.session.workspaceId),
          eq(scanJobs.idempotencyKey, options.idempotencyKey),
          inArray(scanJobs.status, ["queued", "running", "completed", "completed_with_errors"])
        )
      )
      .orderBy(desc(scanJobs.createdAt))
      .limit(1);

    if (existingJob) {
      const items = await options.db
        .select()
        .from(scanJobItems)
        .where(eq(scanJobItems.jobId, existingJob.id))
        .orderBy(asc(scanJobItems.id));
      return { job: existingJob, items, deduplicated: true };
    }
  }

  const jobId = `job_${crypto.randomUUID().slice(0, 12)}`;
  const nowIso = new Date().toISOString();
  const uniqueCodes = Array.from(
    new Set(options.countryCodes.map((c) => c.trim().toUpperCase()))
  );

  const newJob: ScanJobRow = {
    id: jobId,
    workspaceId: options.session.workspaceId,
    userId: options.session.userId,
    idempotencyKey: options.idempotencyKey ?? null,
    status: "queued",
    countryCodesJson: JSON.stringify(uniqueCodes),
    platformsJson: JSON.stringify(options.platforms),
    customTopic: options.customTopic ?? null,
    targetCustomer: options.targetCustomer ?? null,
    objective: options.objective ?? null,
    totalCountries: uniqueCodes.length,
    completedCountries: 0,
    failedCountries: 0,
    errorSummary: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await options.db.insert(scanJobs).values(newJob);

  const itemRows: ScanJobItemRow[] = uniqueCodes.map((code, idx) => {
    const cap = MARKET_CAPABILITY_BY_CODE[code];
    return {
      id: `${jobId}_item_${String(idx + 1).padStart(3, "0")}`,
      jobId,
      countryCode: code,
      countryName: cap?.name ?? code,
      status: "queued",
      scanId: null,
      attemptCount: 0,
      totalCollected: 0,
      providerSummaryJson: null,
      errorMessage: null,
      startedAt: null,
      completedAt: null,
      updatedAt: nowIso,
    };
  });

  // D1 allows at most 100 bound parameters per statement; size batches by column count.
  const D1_MAX_BOUND_PARAMS = 100;
  const rowsPerInsert = Math.max(
    1,
    Math.floor(D1_MAX_BOUND_PARAMS / Object.keys(itemRows[0] ?? { id: "" }).length)
  );
  for (let i = 0; i < itemRows.length; i += rowsPerInsert) {
    await options.db.insert(scanJobItems).values(itemRows.slice(i, i + rowsPerInsert));
  }

  await logSecurityAuditEvent(options.db, {
    workspaceId: options.session.workspaceId,
    actorRole: options.session.role,
    action: "scan_job_created",
    targetId: jobId,
    metadata: { countriesCount: uniqueCodes.length, countryCodes: uniqueCodes.slice(0, 10) },
  });

  return { job: newJob, items: itemRows };
}

/**
 * Recovers stale `running` items that crashed or timed out across Worker restarts (>90s).
 */
export async function recoverStaleRunningJobItems(
  db: AppDb,
  jobId: string,
  nowMs = Date.now()
): Promise<number> {
  const items = await db
    .select()
    .from(scanJobItems)
    .where(and(eq(scanJobItems.jobId, jobId), eq(scanJobItems.status, "running")));

  let recovered = 0;
  for (const item of items) {
    const refMs = Date.parse(item.updatedAt || item.startedAt || "");
    if (!Number.isNaN(refMs) && nowMs - refMs > STALE_ITEM_LOCK_MS) {
      await db
        .update(scanJobItems)
        .set({
          status: "queued",
          errorMessage: "Recovered after interrupted Worker invocation",
          updatedAt: new Date(nowMs).toISOString(),
        })
        .where(eq(scanJobItems.id, item.id));
      recovered++;
    }
  }
  return recovered;
}

async function recomputeAndPersistJobRollup(
  db: AppDb,
  job: ScanJobRow
): Promise<ScanJobWithItems> {
  const items = await db
    .select()
    .from(scanJobItems)
    .where(eq(scanJobItems.jobId, job.id))
    .orderBy(asc(scanJobItems.id));

  const completed = items.filter(
    (i) => i.status === "completed" || i.status === "completed_with_errors"
  ).length;
  const failed = items.filter((i) => i.status === "failed").length;
  const cancelled = items.filter((i) => i.status === "cancelled").length;
  const pendingOrRunning = items.filter(
    (i) => i.status === "queued" || i.status === "running"
  ).length;
  const anyPartial = items.some((i) => i.status === "completed_with_errors");

  let nextStatus: ScanStatusValue = job.status;
  if (job.status === "cancelled") {
    nextStatus = "cancelled";
  } else if (pendingOrRunning > 0) {
    nextStatus = "running";
  } else if (completed > 0 && (failed > 0 || cancelled > 0 || anyPartial)) {
    nextStatus = "completed_with_errors";
  } else if (completed === items.length && items.length > 0) {
    nextStatus = "completed";
  } else if (cancelled === items.length) {
    nextStatus = "cancelled";
  } else {
    nextStatus = "failed";
  }

  if (!isValidJobStatusTransition(job.status, nextStatus)) {
    nextStatus = job.status;
  }

  const errorSamples = items
    .filter((i) => i.errorMessage)
    .slice(0, 3)
    .map((i) => `${i.countryCode}: ${i.errorMessage}`)
    .join(" | ");

  const nowIso = new Date().toISOString();
  await db
    .update(scanJobs)
    .set({
      status: nextStatus,
      completedCountries: completed,
      failedCountries: failed,
      errorSummary: errorSamples || null,
      updatedAt: nowIso,
    })
    .where(eq(scanJobs.id, job.id));

  const [updatedJob] = await db
    .select()
    .from(scanJobs)
    .where(eq(scanJobs.id, job.id))
    .limit(1);

  return { job: updatedJob ?? { ...job, status: nextStatus }, items };
}

/**
 * Executes at most 1 queued country item per invocation so Cloudflare Workers Free Plan's
 * 50-subrequest limit is strictly respected on every step while persisting durable checkpoints in D1.
 */
export async function executeNextScanJobStep(options: {
  db: AppDb;
  jobId: string;
  session: WorkspaceSession;
  harvestOverride?: ExecuteLiveScanOptions["harvestOverride"];
  nowMs?: number;
}): Promise<{
  state: ScanJobWithItems;
  stepOutcome?: LiveScanOutcome;
  hasMoreQueued: boolean;
}> {
  if (!canWriteWorkspace(options.session.role)) {
    throw new Error("FORBIDDEN_READ_ONLY");
  }

  const current = await getScanJobWithItems(options.db, options.jobId, options.session);
  if (!current) {
    throw new Error("NOT_FOUND");
  }

  if (current.job.status === "cancelled") {
    return { state: current, hasMoreQueued: false };
  }

  await recoverStaleRunningJobItems(options.db, options.jobId, options.nowMs);
  const refreshed = await getScanJobWithItems(options.db, options.jobId, options.session);
  if (!refreshed) throw new Error("NOT_FOUND");

  const nextItem = refreshed.items.find((i) => i.status === "queued");
  if (!nextItem) {
    const rolledUp = await recomputeAndPersistJobRollup(options.db, refreshed.job);
    return { state: rolledUp, hasMoreQueued: false };
  }

  const nowIso = new Date().toISOString();
  if (refreshed.job.status !== "running") {
    assertValidJobStatusTransition(refreshed.job.status, "running");
    await options.db
      .update(scanJobs)
      .set({ status: "running", updatedAt: nowIso })
      .where(eq(scanJobs.id, refreshed.job.id));
    refreshed.job.status = "running";
  }

  await options.db
    .update(scanJobItems)
    .set({
      status: "running",
      attemptCount: nextItem.attemptCount + 1,
      startedAt: nextItem.startedAt ?? nowIso,
      updatedAt: nowIso,
    })
    .where(eq(scanJobItems.id, nextItem.id));

  let platforms: TargetPlatform[] = ["Web / SaaS", "Android", "iOS"];
  try {
    platforms = JSON.parse(refreshed.job.platformsJson) as TargetPlatform[];
  } catch {
    platforms = ["Web / SaaS", "Android", "iOS"];
  }

  let stepOutcome: LiveScanOutcome | undefined;
  try {
    // Re-check cancellation before running external work
    const [latestJob] = await options.db
      .select({ status: scanJobs.status })
      .from(scanJobs)
      .where(eq(scanJobs.id, refreshed.job.id))
      .limit(1);
    if (latestJob?.status === "cancelled") {
      await options.db
        .update(scanJobItems)
        .set({
          status: "cancelled",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(scanJobItems.id, nextItem.id));
      const cancelledState = await getScanJobWithItems(options.db, options.jobId, options.session);
      return { state: cancelledState ?? refreshed, hasMoreQueued: false };
    }

    stepOutcome = await executeAndPersistLiveScan({
      db: options.db,
      countryCode: nextItem.countryCode,
      platforms,
      customTopic: refreshed.job.customTopic ?? undefined,
      targetCustomer: refreshed.job.targetCustomer ?? undefined,
      objective: refreshed.job.objective ?? undefined,
      workspaceId: refreshed.job.workspaceId,
      userId: refreshed.job.userId,
      idempotencyKey: `${refreshed.job.id}:${nextItem.countryCode}:attempt:${nextItem.attemptCount + 1}`,
      jobId: refreshed.job.id,
      harvestOverride: options.harvestOverride,
    });

    const doneIso = new Date().toISOString();
    await options.db
      .update(scanJobItems)
      .set({
        status: stepOutcome.status,
        scanId: stepOutcome.scanId,
        totalCollected: stepOutcome.totalCollected,
        providerSummaryJson: JSON.stringify(stepOutcome.liveSourceStats),
        errorMessage: stepOutcome.error ?? null,
        completedAt: doneIso,
        updatedAt: doneIso,
      })
      .where(eq(scanJobItems.id, nextItem.id));
  } catch (err) {
    const safeMsg = sanitizePublicError(err, "Country scan execution failed");
    const errIso = new Date().toISOString();
    await options.db
      .update(scanJobItems)
      .set({
        status: "failed",
        errorMessage: safeMsg,
        completedAt: errIso,
        updatedAt: errIso,
      })
      .where(eq(scanJobItems.id, nextItem.id));
  }

  const finalState = await recomputeAndPersistJobRollup(options.db, refreshed.job);
  const hasMoreQueued = finalState.items.some((i) => i.status === "queued");
  return { state: finalState, stepOutcome, hasMoreQueued };
}

export async function cancelScanJob(options: {
  db: AppDb;
  jobId: string;
  session: WorkspaceSession;
}): Promise<ScanJobWithItems> {
  if (!canWriteWorkspace(options.session.role)) {
    throw new Error("FORBIDDEN_READ_ONLY");
  }
  const current = await getScanJobWithItems(options.db, options.jobId, options.session);
  if (!current) throw new Error("NOT_FOUND");

  if (current.job.status === "completed") {
    return current;
  }

  assertValidJobStatusTransition(current.job.status, "cancelled");
  const nowIso = new Date().toISOString();

  await options.db
    .update(scanJobItems)
    .set({
      status: "cancelled",
      errorMessage: "Cancelled by user",
      updatedAt: nowIso,
    })
    .where(
      and(
        eq(scanJobItems.jobId, options.jobId),
        inArray(scanJobItems.status, ["queued", "running"])
      )
    );

  await options.db
    .update(scanJobs)
    .set({ status: "cancelled", updatedAt: nowIso })
    .where(eq(scanJobs.id, options.jobId));

  await logSecurityAuditEvent(options.db, {
    workspaceId: options.session.workspaceId,
    actorRole: options.session.role,
    action: "scan_job_cancelled",
    targetId: options.jobId,
  });

  const updated = await getScanJobWithItems(options.db, options.jobId, options.session);
  return updated ?? current;
}

/**
 * Retries ONLY failed or cancelled items while preserving completed country scans (Phase 3.3 & 3.5).
 */
export async function retryFailedScanJobItems(options: {
  db: AppDb;
  jobId: string;
  session: WorkspaceSession;
}): Promise<ScanJobWithItems> {
  if (!canWriteWorkspace(options.session.role)) {
    throw new Error("FORBIDDEN_READ_ONLY");
  }
  const current = await getScanJobWithItems(options.db, options.jobId, options.session);
  if (!current) throw new Error("NOT_FOUND");

  const retryableItems = current.items.filter(
    (i) => i.status === "failed" || i.status === "cancelled"
  );
  if (retryableItems.length === 0) {
    return current;
  }

  assertValidJobStatusTransition(current.job.status, "queued");
  const nowIso = new Date().toISOString();

  await options.db
    .update(scanJobItems)
    .set({
      status: "queued",
      errorMessage: null,
      completedAt: null,
      updatedAt: nowIso,
    })
    .where(
      and(
        eq(scanJobItems.jobId, options.jobId),
        inArray(scanJobItems.status, ["failed", "cancelled"])
      )
    );

  await options.db
    .update(scanJobs)
    .set({
      status: "queued",
      failedCountries: 0,
      errorSummary: null,
      updatedAt: nowIso,
    })
    .where(eq(scanJobs.id, options.jobId));

  await logSecurityAuditEvent(options.db, {
    workspaceId: options.session.workspaceId,
    actorRole: options.session.role,
    action: "scan_job_retried",
    targetId: options.jobId,
    metadata: { retriedCount: retryableItems.length },
  });

  const updated = await getScanJobWithItems(options.db, options.jobId, options.session);
  return updated ?? current;
}
