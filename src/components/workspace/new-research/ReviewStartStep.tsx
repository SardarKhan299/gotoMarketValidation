import type { ComponentType, ReactNode } from "react";
import { ArrowLeft, Layers, Loader2, MapPin, Play, Radar, Save, Sparkles, Target } from "lucide-react";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { flagEmoji } from "@/lib/utils";
import { ErrorState } from "@/components/ui/StateViews";
import type { SupportedPlatform } from "../constants";

interface ReviewStartStepProps {
  selectedCountries: string[];
  selectedPlatforms: SupportedPlatform[];
  customTopic: string;
  targetCustomer: string;
  objective: string;
  workspaceId: string;
  confirmedScope: boolean;
  onConfirmedScopeChange: (value: boolean) => void;
  submitError: string | null;
  isSubmitting: boolean;
  isSteppingJob: boolean;
  onBack: () => void;
  onStart: () => void;
}

function getStartButtonLabel(selectedCountries: string[]) {
  if (selectedCountries.length === 0) return "Select at least 1 market";
  if (selectedCountries.length === 1) return `Start research (${selectedCountries[0]})`;
  return `Start research for ${selectedCountries.length} markets`;
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  onEdit,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  onEdit?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
        {onEdit && (
          <button type="button" onClick={onEdit} className="text-xs font-semibold text-blue-700 hover:underline">
            Edit
          </button>
        )}
      </div>
      <p className="text-sm font-semibold text-slate-900">{value}</p>
      {children}
    </div>
  );
}

export function ReviewStartStep({
  selectedCountries,
  selectedPlatforms,
  customTopic,
  targetCustomer,
  objective,
  workspaceId,
  confirmedScope,
  onConfirmedScopeChange,
  submitError,
  isSubmitting,
  isSteppingJob,
  onBack,
  onStart,
}: ReviewStartStepProps) {
  const count = selectedCountries.length;
  const focus = customTopic.trim() || "Broad discovery: regulatory, workflow & storefront pain";

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Ready to launch</h2>
        <p className="mt-1 text-sm text-slate-500">Quick check before we start collecting live signals.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <SummaryCard icon={MapPin} label="Markets" value={`${count} ${count === 1 ? "country" : "countries"}`} onEdit={onBack}>
          <div className="flex flex-wrap gap-1">
            {selectedCountries.slice(0, 8).map((code) => {
              const m = MARKET_CAPABILITY_BY_CODE[code];
              return (
                <span key={code} title={m?.name ?? code} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">
                  <span aria-hidden="true">{m ? flagEmoji(m.iso2) : ""}</span>
                  {code}
                </span>
              );
            })}
            {count > 8 && (
              <span className="rounded-md px-1.5 py-0.5 text-xs font-medium text-slate-500">+{count - 8}</span>
            )}
          </div>
        </SummaryCard>

        <SummaryCard icon={Layers} label="Platforms" value={`${selectedPlatforms.length} selected`} onEdit={onBack}>
          <div className="flex flex-wrap gap-1">
            {selectedPlatforms.map((p) => (
              <span key={p} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">{p}</span>
            ))}
          </div>
        </SummaryCard>

        <SummaryCard icon={Target} label="Focus" value={focus}>
          {(targetCustomer.trim() || objective.trim()) && (
            <p className="text-xs leading-relaxed text-slate-500">
              {targetCustomer.trim() && <>For {targetCustomer.trim()}. </>}
              {objective.trim()}
            </p>
          )}
        </SummaryCard>
      </div>

      <div className="rounded-xl bg-slate-50 p-4 sm:p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">What happens next</h3>
        <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
          <li className="flex gap-2.5">
            <Radar className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span>We scan free public sources (Reddit, Hacker News, GitHub, App Store, Google Play, Google News and more). Up to 44 requests per country.</span>
          </li>
          <li className="flex gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span>Gemini and Serper are only used if their API keys are set. They bill your own accounts.</span>
          </li>
          {count > 1 && (
            <li className="flex gap-2.5">
              <Save className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <span>Countries run one by one and progress is saved, so a refresh won&apos;t lose anything.</span>
            </li>
          )}
        </ul>
      </div>

      <label
        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
          confirmedScope ? "border-blue-500 bg-blue-50/50" : "border-slate-200 hover:border-slate-300"
        }`}
      >
        <input
          type="checkbox"
          checked={confirmedScope}
          onChange={(e) => onConfirmedScopeChange(e.target.checked)}
          className="h-5 w-5 shrink-0 rounded border-slate-300 accent-blue-600"
        />
        <span className="text-sm text-slate-700">
          I confirm: run live searches for <strong className="text-slate-900">{count} {count === 1 ? "country" : "countries"}</strong> and save results to{" "}
          <span className="rounded bg-slate-100 px-1 font-mono text-xs">{workspaceId}</span>.
        </span>
      </label>

      {submitError && (
        <ErrorState
          title="Research execution error"
          message={submitError}
          onRetry={onStart}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>

        <button
          type="button"
          disabled={
            isSubmitting ||
            isSteppingJob ||
            selectedCountries.length === 0 ||
            !confirmedScope
          }
          onClick={onStart}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Starting research...</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{getStartButtonLabel(selectedCountries)}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
