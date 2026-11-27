"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Shield } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/ui/StateViews";
import type { WorkspaceRole } from "@/lib/security/session";

interface AuditEventItem {
  id: string;
  action: string;
  actorRole: string;
  targetId: string | null;
  createdAt: string;
}

interface CapabilitySummaryResponse {
  summary: {
    totalSupportedMarkets: number;
    optionalIntegrations: {
      geminiSynthesis: boolean;
      serperGoogleSearch: boolean;
      stripeLiveDeposits: boolean;
    };
    runtimeLimits: {
      isCloudflareWorkers: boolean;
      harvesterSubrequestBudgetPerCountry: number;
      competitorSubrequestBudgetPerCountry: number;
      maxBatchCountries: number;
      executionModeNote: string;
    };
  };
}

export function WorkspaceSettingsView({
  currentWorkspaceId,
  currentRole,
  onWorkspaceChanged,
}: {
  currentWorkspaceId: string;
  currentRole: WorkspaceRole;
  onWorkspaceChanged: () => void;
}) {
  const [workspaceInput, setWorkspaceInput] = useState(currentWorkspaceId);
  const [roleInput, setRoleInput] = useState<WorkspaceRole>(currentRole);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [capabilities, setCapabilities] = useState<CapabilitySummaryResponse["summary"] | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEventItem[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const loadSettingsData = async () => {
    setLoadingMeta(true);
    setErrorMsg(null);
    try {
      const [capRes, wsRes] = await Promise.all([
        fetch("/api/capabilities"),
        fetch("/api/workspace"),
      ]);
      if (capRes.ok) {
        const capJson = (await capRes.json()) as CapabilitySummaryResponse;
        setCapabilities(capJson.summary);
      }
      if (wsRes.ok) {
        const wsJson = (await wsRes.json()) as { auditEvents?: AuditEventItem[] };
        setAuditEvents(wsJson.auditEvents ?? []);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load workspace settings");
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    void loadSettingsData();
  }, [currentWorkspaceId, currentRole]);

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: workspaceInput.trim(),
          role: roleInput,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Failed to update workspace session");
      }
      setStatusMsg(`Switched active session to ${workspaceInput.trim()} (${roleInput}).`);
      onWorkspaceChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update session");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-blue-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Workspace Isolation &amp; Role Session
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Scans, durable research jobs, and exports are isolated server-side by signed HttpOnly workspace session cookies. Switch workspaces to separate client engagements or test read-only permissions.
        </p>

        <form onSubmit={handleSaveSession} className="mt-4 grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label htmlFor="ws-id-input" className="block text-xs font-semibold text-slate-800">
              Workspace ID
            </label>
            <input
              id="ws-id-input"
              type="text"
              required
              minLength={3}
              maxLength={48}
              value={workspaceInput}
              onChange={(e) => setWorkspaceInput(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="ws-role-select" className="block text-xs font-semibold text-slate-800">
              Session Role
            </label>
            <select
              id="ws-role-select"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value as WorkspaceRole)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
            >
              <option value="owner">Workspace Owner (Full access)</option>
              <option value="admin">Administrator (Manage &amp; share)</option>
              <option value="researcher">Researcher / Editor (Run &amp; edit)</option>
              <option value="read_only_client">Read-Only Client (View &amp; export only)</option>
            </select>
          </div>

          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>Apply session</span>
            </button>
          </div>
        </form>

        {statusMsg && (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <div className="mt-3">
            <ErrorState message={errorMsg} onRetry={() => void loadSettingsData()} />
          </div>
        )}
      </section>

      {loadingMeta ? (
        <LoadingState label="Loading runtime capability configuration..." rows={2} />
      ) : (
        <>
          {capabilities && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 text-xs">
              <h2 className="text-sm font-semibold text-slate-900">
                Runtime Capabilities &amp; Integration Status
              </h2>
              <p className="mt-1 text-slate-600">{capabilities.runtimeLimits.executionModeNote}</p>

              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-slate-600">Supported Markets</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {capabilities.totalSupportedMarkets} (Tiers 1–4)
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-slate-600">Per-Country Request Budget</dt>
                  <dd className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {capabilities.runtimeLimits.harvesterSubrequestBudgetPerCountry} harvest +{" "}
                    {capabilities.runtimeLimits.competitorSubrequestBudgetPerCountry} competitor
                  </dd>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <dt className="text-slate-600">Optional Paid Integrations</dt>
                  <dd className="mt-1 space-y-0.5 font-mono text-[11px] text-slate-800">
                    <div>Gemini AI: {capabilities.optionalIntegrations.geminiSynthesis ? "Configured" : "Off (Deterministic mode)"}</div>
                    <div>Serper SERP: {capabilities.optionalIntegrations.serperGoogleSearch ? "Configured" : "Off (Public feeds)"}</div>
                    <div>Stripe Live: {capabilities.optionalIntegrations.stripeLiveDeposits ? "Configured" : "Off (Simulated D1)"}</div>
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {auditEvents.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 text-xs">
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Workspace Security Audit Events
              </h2>
              <div className="mt-3 divide-y divide-slate-100">
                {auditEvents.slice(0, 10).map((ev) => (
                  <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-mono font-semibold text-slate-900">{ev.action}</span>{" "}
                      {ev.targetId && (
                        <span className="font-mono text-[11px] text-slate-500">
                          · {ev.targetId}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {ev.actorRole} · {new Date(ev.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
