"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ScanRow } from "@/db/schema";
import type { WorkspaceRole } from "@/lib/security/session";
import { SavedScansSection } from "../saved-scans/SavedScansSection";

interface Props {
  initialScans: ScanRow[];
  role: WorkspaceRole;
  loadError: string | null;
}

export function SavedScansPageClient({ initialScans, role, loadError }: Props) {
  const router = useRouter();
  const [scans, setScans] = useState<ScanRow[]>(initialScans);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(loadError);
  const canWrite = role === "owner" || role === "admin" || role === "researcher";
  const canAdmin = role === "owner" || role === "admin";

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scans");
      const json = (await res.json()) as { scans?: ScanRow[]; error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to load saved scans");
      setScans(json.scans ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load saved scans");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (scanId: string) => {
    if (!canAdmin) return;
    try {
      const res = await fetch(`/api/scans/${scanId}`, { method: "DELETE" });
      if (res.ok) setScans((prev) => prev.filter((s) => s.id !== scanId));
    } catch {
      // Non-fatal
    }
  };

  return (
    <SavedScansSection
      scans={scans}
      loading={loading}
      error={error}
      canWrite={canWrite}
      canAdmin={canAdmin}
      onRetry={() => void refresh()}
      onStartNew={() => router.push("/")}
      onDelete={(id) => void handleDelete(id)}
    />
  );
}
