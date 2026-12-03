"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CollapsibleCard } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";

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
      setMessage("Added. Refreshing the list...");
      await onRefresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to add this hypothesis.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <CollapsibleCard
      className="shadow-none"
      title={
        <>
          <Plus className="size-4 text-slate-400" aria-hidden="true" />
          Add your own idea
        </>
      }
      meta={<Badge variant="warning">Class E</Badge>}
      contentClassName="space-y-2 p-4"
    >
      <p className="text-[11px] text-slate-500">
        Your own guesses are kept separate (max 10%) and never change the scores.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={excerpt}
          onChange={(event) => setExcerpt(event.target.value)}
          placeholder="Describe a possible problem (at least 10 characters)"
          aria-label="Your problem idea"
          className="h-11 flex-1"
        />
        <Button className="min-h-11" disabled={saving || excerpt.trim().length < 10} onClick={() => void addHypothesis()}>
          {saving ? "Adding..." : "Add idea"}
        </Button>
      </div>
      {message && <p className="text-xs text-slate-600">{message}</p>}
    </CollapsibleCard>
  );
}
