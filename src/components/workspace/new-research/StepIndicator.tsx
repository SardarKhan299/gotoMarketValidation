import { Check } from "lucide-react";
import type { WizardStep } from "../constants";

interface StepIndicatorProps {
  step: WizardStep;
  onStepChange: (step: WizardStep) => void;
  /** Step 4 (progress) only exists once a multi-country job has been started. */
  hasRun?: boolean;
}

const STEPS = [
  { num: 1, title: "Define research" },
  { num: 2, title: "Markets & platforms" },
  { num: 3, title: "Review & start" },
  { num: 4, title: "Progress" },
] as const;

export function StepIndicator({ step, onStepChange, hasRun = false }: StepIndicatorProps) {
  return (
    <ol aria-label="Research creation steps" className="flex items-center gap-2 sm:gap-4">
      {STEPS.map((st, i) => {
        const current = step === st.num;
        const done = step > st.num;
        const locked = st.num === 4 && !hasRun;
        return (
          <li key={st.num} className="flex flex-1 items-center gap-2 sm:gap-4 last:flex-none">
            <button
              type="button"
              aria-current={current ? "step" : undefined}
              onClick={() => onStepChange(st.num)}
              disabled={locked}
              className="group flex min-h-[44px] items-center gap-2.5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                  current
                    ? "bg-black text-white ring-4 ring-black/15"
                    : done
                      ? "bg-black text-white"
                      : "border border-slate-300 bg-white text-slate-500 group-hover:border-slate-400"
                }`}
              >
                {done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : st.num}
              </span>
              <span
                className={`hidden whitespace-nowrap text-sm font-semibold sm:inline ${
                  current ? "text-slate-900" : "text-slate-500 group-hover:text-slate-800"
                }`}
              >
                {st.title}
              </span>
            </button>
            {i < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={`h-0.5 flex-1 rounded-full ${done ? "bg-black" : "bg-slate-200"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
