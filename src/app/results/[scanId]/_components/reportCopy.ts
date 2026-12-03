/**
 * Plain-language copy for the scan report.
 * Every technical term keeps a short "tech" label so analysts can still map it,
 * but the primary text is readable by non-technical founders.
 */

export type VerdictTone = "good" | "maybe" | "bad";

export function verdictInfo(verdict: string): { label: string; summary: string; tone: VerdictTone } {
  if (verdict === "Tier 1 Go") {
    return { label: "Go", summary: "Strong idea — worth testing now", tone: "good" };
  }
  if (verdict === "Tier 2 Hold") {
    return { label: "Maybe", summary: "Promising — needs more proof first", tone: "maybe" };
  }
  return { label: "Skip", summary: "Weak signal — not worth building yet", tone: "bad" };
}

export const TONE_CLASSES: Record<VerdictTone, { pill: string; bar: string; ring: string; text: string }> = {
  good: { pill: "border-emerald-200 bg-emerald-50 text-emerald-800", bar: "bg-emerald-500", ring: "stroke-emerald-500", text: "text-emerald-700" },
  maybe: { pill: "border-amber-200 bg-amber-50 text-amber-800", bar: "bg-amber-500", ring: "stroke-amber-500", text: "text-amber-700" },
  bad: { pill: "border-rose-200 bg-rose-50 text-rose-800", bar: "bg-rose-500", ring: "stroke-rose-500", text: "text-rose-700" },
};

/** "Canada (CA) Live Signal: Tax Filing Compliance" → "Tax Filing Compliance" */
export function cleanTitle(title: string): string {
  return title.replace(/^.*?Live Signal:\s*/i, "").trim() || title;
}

/** The six scoring factors, in weight order. `weight` matches the engine multipliers. */
export const SCORE_FACTORS = [
  { key: "painScore", label: "How painful", tech: "Pain", weight: 5, hint: "How much the problem hurts people today" },
  { key: "wtpScore", label: "Will they pay", tech: "WTP", weight: 4, hint: "Signs people already spend money to fix it" },
  { key: "frequencyScore", label: "How often", tech: "Frequency", weight: 3, hint: "How often the problem comes up" },
  { key: "whitespaceScore", label: "Room to compete", tech: "Whitespace", weight: 3, hint: "How few good solutions exist" },
  { key: "organicScore", label: "Free reach", tech: "Organic", weight: 3, hint: "Can you reach buyers without paid ads" },
  { key: "urgencyScore", label: "Urgency", tech: "Urgency", weight: 2, hint: "Deadlines or rules forcing action" },
] as const;

export type ScoreFactorKey = (typeof SCORE_FACTORS)[number]["key"];

export const stripPerInstall = (v: string) => v.replace(" / install", "");
