import { ArrowRight, Search, Sparkles, Target, Users } from "lucide-react";
import { UI_CONSTRAINTS } from "../constants";

interface DefineResearchStepProps {
  customTopic: string;
  targetCustomer: string;
  objective: string;
  onCustomTopicChange: (value: string) => void;
  onTargetCustomerChange: (value: string) => void;
  onObjectiveChange: (value: string) => void;
  onContinue: () => void;
}

const TOPIC_IDEAS = [
  "E-invoicing compliance",
  "Clinic scheduling",
  "Contractor payroll",
  "Restaurant inventory",
  "Freelancer taxes",
];

const fieldClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10";

export function DefineResearchStep({
  customTopic,
  targetCustomer,
  objective,
  onCustomTopicChange,
  onTargetCustomerChange,
  onObjectiveChange,
  onContinue,
}: DefineResearchStepProps) {
  const max = UI_CONSTRAINTS.maxTopicLength;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="space-y-8 p-6 sm:p-8">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            What do you want to research?
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Name a problem or industry, or leave everything empty to discover what hurts most in a country.
          </p>
        </div>

        {/* Main topic */}
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="research-topic-input" className="text-sm font-semibold text-slate-900">
              Problem, industry or idea{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <span className={`font-mono text-[11px] ${customTopic.length > max * 0.9 ? "text-amber-600" : "text-slate-400"}`}>
              {customTopic.length}/{max}
            </span>
          </div>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              id="research-topic-input"
              type="text"
              maxLength={max}
              value={customTopic}
              onChange={(e) => onCustomTopicChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onContinue()}
              placeholder="e.g. e-invoicing compliance"
              className="h-14 w-full rounded-xl border border-slate-200 bg-slate-50 pl-12 pr-4 text-base text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Try:
            </span>
            {TOPIC_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => onCustomTopicChange(idea)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  customTopic === idea
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {idea}
              </button>
            ))}
          </div>
        </div>

        {/* Optional refinements */}
        <div className="rounded-xl border border-dashed border-slate-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Optional · narrow it down
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="target-customer-input" className="text-sm font-medium text-slate-700">
                Who is the customer?
              </label>
              <div className="relative mt-1.5">
                <Users className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="target-customer-input"
                  type="text"
                  maxLength={UI_CONSTRAINTS.maxCustomerLength}
                  value={targetCustomer}
                  onChange={(e) => onTargetCustomerChange(e.target.value)}
                  placeholder="e.g. dental clinics, small agencies"
                  className={fieldClass}
                />
              </div>
            </div>
            <div>
              <label htmlFor="research-objective-input" className="text-sm font-medium text-slate-700">
                What&apos;s your goal?
              </label>
              <div className="relative mt-1.5">
                <Target className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="research-objective-input"
                  type="text"
                  maxLength={UI_CONSTRAINTS.maxObjectiveLength}
                  value={objective}
                  onChange={(e) => onObjectiveChange(e.target.value)}
                  placeholder="e.g. compare Germany vs Netherlands"
                  className={fieldClass}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 sm:px-8">
        <p className="text-xs text-slate-400">
          {customTopic.trim() ? "Focused search" : "Broad discovery mode"}
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <span>Choose markets</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
