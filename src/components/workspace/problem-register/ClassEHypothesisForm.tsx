"use client";

import { useState } from "react";

interface ClassEHypothesisFormProps {
  scanId: string;
  onRefresh: () => Promise<void>;
}

export function ClassEHypothesisForm({ scanId, onRefresh }: ClassEHypothesisFormProps) {
  const [excerpt, setExcerpt] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const addHypothesis = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/scans/${scanId}/class-e`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excerpt: excerpt.trim() }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(result.error || "Failed to add this hypothesis.");
        return;
      }

      setExcerpt("");
      setMessage("Hypothesis added. Refreshing the register...");
      await onRefresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to add this hypothesis.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-4 my-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 sm:mx-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-slate-800">Add an internal hypothesis</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Class E ideas are capped at 10% and do not affect validation scores.
          </p>
        </div>
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-800">
          CLASS E
        </span>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={excerpt}
          onChange={(event) => setExcerpt(event.target.value)}
          placeholder="Describe a possible problem (at least 10 characters)"
          className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-900/5"
        />
        <button
          type="button"
          disabled={saving || excerpt.trim().length < 10}
          onClick={() => void addHypothesis()}
          className="h-11 shrink-0 rounded-xl bg-black px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? "Adding..." : "Add hypothesis"}
        </button>
      </div>
      {message && <p className="mt-2 text-xs text-slate-600">{message}</p>}
    </section>
  );
}
