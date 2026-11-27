import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import {
  cancelScanJob,
  executeNextScanJobStep,
  getScanJobWithItems,
  retryFailedScanJobItems,
} from "@/lib/engine/jobRunner";
import {
  canWriteWorkspace,
  resolveWorkspaceSession,
  sanitizePublicError,
} from "@/lib/security/session";

const JobActionSchema = z.object({
  action: z.enum(["step", "cancel", "retry"]),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    const db = await getDb();

    const state = await getScanJobWithItems(db, jobId, session);
    if (!state) {
      return NextResponse.json({ error: "Research job not found" }, { status: 404 });
    }

    return NextResponse.json(state);
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN_WORKSPACE") {
      return NextResponse.json(
        { error: "Access denied: job belongs to another workspace" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to load research job") },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    const session = await resolveWorkspaceSession(request);
    if (!canWriteWorkspace(session.role)) {
      return NextResponse.json(
        { error: "Read-only client role cannot modify research jobs" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = JobActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid job action", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = await getDb();

    if (parsed.data.action === "cancel") {
      const cancelled = await cancelScanJob({ db, jobId, session });
      return NextResponse.json({ state: cancelled, hasMoreQueued: false });
    }

    if (parsed.data.action === "retry") {
      const retried = await retryFailedScanJobItems({ db, jobId, session });
      return NextResponse.json({
        state: retried,
        hasMoreQueued: retried.items.some((i) => i.status === "queued"),
      });
    }

    const stepResult = await executeNextScanJobStep({ db, jobId, session });
    return NextResponse.json(stepResult);
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN_WORKSPACE") {
      return NextResponse.json(
        { error: "Access denied: job belongs to another workspace" },
        { status: 403 }
      );
    }
    if (error instanceof Error && error.message === "FORBIDDEN_READ_ONLY") {
      return NextResponse.json(
        { error: "Read-only client role cannot modify research jobs" },
        { status: 403 }
      );
    }
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Research job not found" }, { status: 404 });
    }
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to execute job action") },
      { status: 500 }
    );
  }
}
