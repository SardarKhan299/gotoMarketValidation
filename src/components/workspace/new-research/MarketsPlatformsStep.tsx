import dynamic from "next/dynamic";
import { AppWindow, ArrowLeft, ArrowRight, Check, Globe, Smartphone, X } from "lucide-react";
import { LoadingState } from "@/components/ui/StateViews";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import { SUPPORTED_PLATFORMS_UI, type SupportedPlatform } from "../constants";

const CountrySelector = dynamic(
  () => import("@/components/workspace/CountrySelector").then((m) => m.CountrySelector),
  { loading: () => <LoadingState label="Loading countries..." rows={3} /> }
);

const PLATFORM_META: Record<SupportedPlatform, { icon: typeof Globe; hint: string }> = {
  "Web / SaaS": { icon: Globe, hint: "Websites, SaaS & forums" },
  Android: { icon: Smartphone, hint: "Google Play reviews" },
  iOS: { icon: AppWindow, hint: "App Store reviews" },
};

const MAX_CHIPS = 4;

interface MarketsPlatformsStepProps {
  selectedCountries: string[];
  inspectorCountry: string;
  selectedPlatforms: SupportedPlatform[];
  onSelectedCountriesChange: (codes: string[]) => void;
  onInspectCountry: (code: string) => void;
  onTogglePlatform: (platform: SupportedPlatform) => void;
  onSelectAllPlatforms: () => void;
  onBack: () => void;
  onContinue: () => void;
}

function SectionHeading({ num, title, hint }: { num: number; title: string; hint: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
        {num}
      </span>
      <div>
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="text-sm text-slate-500">{hint}</p>
      </div>
    </div>
  );
}

export function MarketsPlatformsStep({
  selectedCountries,
  inspectorCountry,
  selectedPlatforms,
  onSelectedCountriesChange,
  onInspectCountry,
  onTogglePlatform,
  onSelectAllPlatforms,
  onBack,
  onContinue,
}: MarketsPlatformsStepProps) {
  const count = selectedCountries.length;
  const canContinue = count > 0 && selectedPlatforms.length > 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="space-y-10 p-6 sm:p-8">
        <div className="space-y-5">
          <SectionHeading
            num={1}
            title="Where do you want to look?"
            hint="Pick one country for a live scan, or several to queue them one by one."
          />
          <CountrySelector
            selectedCodes={selectedCountries}
            activeInspectorCode={inspectorCountry}
            onChangeSelectedCodes={onSelectedCountriesChange}
            onInspectCountry={onInspectCountry}
          />
        </div>

        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <SectionHeading
              num={2}
              title="Which platforms?"
              hint="Where should we listen for problems?"
            />
            {selectedPlatforms.length < SUPPORTED_PLATFORMS_UI.length && (
              <button
                type="button"
                onClick={onSelectAllPlatforms}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Select all
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {SUPPORTED_PLATFORMS_UI.map((platform) => {
              const active = selectedPlatforms.includes(platform);
              const { icon: Icon, hint } = PLATFORM_META[platform];
              return (
                <button
                  key={platform}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onTogglePlatform(platform)}
                  className={`flex items-center gap-3.5 rounded-xl border bg-white p-4 text-left transition ${
                    active
                      ? "border-blue-500 shadow-[0_0_0_3px_rgba(37,99,235,0.08)]"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition ${
                      active ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className={`block text-sm font-semibold ${active ? "text-slate-900" : "text-slate-600"}`}>{platform}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition ${
                      active ? "bg-blue-600 text-white" : "border border-slate-300 text-transparent"
                    }`}
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky selection bar */}
      <div className="sticky bottom-0 flex flex-col gap-3 border-t border-slate-200 bg-white/95 px-6 py-4 backdrop-blur sm:flex-row sm:items-center sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>

        <div
          role="list"
          aria-label="Selected target countries"
          className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
        >
          {count === 0 ? (
            <span className="text-sm text-slate-500">No country selected yet</span>
          ) : (
            <>
            {selectedCountries.slice(0, MAX_CHIPS).map((code) => (
              <span
                key={code}
                role="listitem"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-xs font-semibold text-slate-700"
              >
                {MARKET_CAPABILITY_BY_CODE[code]?.name ?? code}
                <button
                  type="button"
                  onClick={() => onSelectedCountriesChange(selectedCountries.filter((c) => c !== code))}
                  aria-label={`Remove ${MARKET_CAPABILITY_BY_CODE[code]?.name ?? code}`}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-900"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
            {count > MAX_CHIPS && (
              <span role="listitem" className="text-xs font-semibold text-slate-500">
                +{count - MAX_CHIPS} more
              </span>
            )}
            {count > 1 && (
              <button
                type="button"
                onClick={() => onSelectedCountriesChange([])}
                className="ml-1 text-xs font-semibold text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
              >
                Clear all
              </button>
            )}
            </>
          )}
        </div>

        <button
          type="button"
          disabled={!canContinue}
          onClick={onContinue}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Review {count > 0 ? `${count} ${count === 1 ? "country" : "countries"}` : ""}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
