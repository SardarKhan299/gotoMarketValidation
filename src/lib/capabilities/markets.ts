import { z } from "zod";
import {
  ALL_COUNTRY_LIST,
  COUNTRY_PACK_SEEDS,
  TIER1_COUNTRY_LIST,
  TIER2_COUNTRY_LIST,
  TIER3_COUNTRY_LIST,
  TIER4_COUNTRY_LIST,
  type CountryPackSeed,
} from "@/db/seedCountryPacks";

function detectWorkersRuntime(): boolean {
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    return true;
  }
  return typeof (globalThis as Record<string, unknown>).WebSocketPair !== "undefined";
}

export const SUPPORTED_PLATFORMS = ["Web / SaaS", "Android", "iOS"] as const;
export type SupportedPlatform = (typeof SUPPORTED_PLATFORMS)[number];

export const INPUT_CONSTRAINTS = {
  maxTopicLength: 120,
  maxCustomerLength: 120,
  maxObjectiveLength: 200,
  maxIdempotencyKeyLength: 80,
  maxBatchCountries: 50,
} as const;

export interface MarketCapability {
  code: string;
  iso2: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  region: string;
  currency: string;
  language: string;
  gl: string;
  hl: string;
  appStoreCountryCode: string;
  researchStatus: "supported";
  supportedPlatforms: readonly SupportedPlatform[];
  supportedProviders: readonly string[];
}

export const PUBLIC_RESEARCH_PROVIDERS = [
  "World Bank Open Data API v2",
  "Wikipedia Action API",
  "Hacker News Algolia Search",
  "StackExchange API v2.3",
  "GitHub Issues & Repositories API",
  "PullPush Reddit Submissions API",
  "Apple iTunes Search & Storefront RSS",
  "Google Play Store & F-Droid Directory",
  "Geo-Locked Google News RSS",
  "Eurostat / ONS UK / Data.gov Regional Open Data",
] as const;

function toMarketCapability(pack: CountryPackSeed): MarketCapability {
  return {
    code: pack.code,
    iso2: pack.iso2,
    name: pack.name,
    tier: pack.tier,
    region: pack.region,
    currency: pack.currency,
    language: pack.language,
    gl: pack.gl,
    hl: pack.hl,
    appStoreCountryCode: pack.appStoreCountryCode,
    researchStatus: "supported",
    supportedPlatforms: SUPPORTED_PLATFORMS,
    supportedProviders: PUBLIC_RESEARCH_PROVIDERS,
  };
}

export const ALL_CAPABILITY_MARKETS: MarketCapability[] = ALL_COUNTRY_LIST.map(toMarketCapability);

export const MARKET_CAPABILITY_BY_CODE: Record<string, MarketCapability> = Object.fromEntries(
  ALL_CAPABILITY_MARKETS.map((m) => [m.code, m])
);

export const SUPPORTED_REGIONS: string[] = Array.from(
  new Set(ALL_CAPABILITY_MARKETS.map((m) => m.region))
).sort();

export function isSupportedCountryCode(rawCode: string): boolean {
  const normalized = rawCode.trim().toUpperCase();
  return Boolean(COUNTRY_PACK_SEEDS[normalized]);
}

export function getCapabilitySummary(options?: {
  geminiConfigured?: boolean;
  serperConfigured?: boolean;
  stripeConfigured?: boolean;
}) {
  const onWorkers = detectWorkersRuntime();
  return {
    totalSupportedMarkets: ALL_CAPABILITY_MARKETS.length,
    scoringMethodologyVersion: "1.0.0",
    tierCounts: {
      tier1: TIER1_COUNTRY_LIST.length,
      tier2: TIER2_COUNTRY_LIST.length,
      tier3: TIER3_COUNTRY_LIST.length,
      tier4: TIER4_COUNTRY_LIST.length,
    },
    regions: SUPPORTED_REGIONS,
    supportedPlatforms: [...SUPPORTED_PLATFORMS],
    publicProviders: [...PUBLIC_RESEARCH_PROVIDERS],
    optionalIntegrations: {
      geminiSynthesis: Boolean(options?.geminiConfigured),
      serperGoogleSearch: Boolean(options?.serperConfigured),
      stripeLiveDeposits: Boolean(options?.stripeConfigured),
    },
    runtimeLimits: {
      isCloudflareWorkers: onWorkers,
      harvesterSubrequestBudgetPerCountry: onWorkers ? 34 : 80,
      competitorSubrequestBudgetPerCountry: onWorkers ? 10 : 35,
      maxConcurrentOutboundConnections: onWorkers ? 5 : 6,
      maxBatchCountries: INPUT_CONSTRAINTS.maxBatchCountries,
      executionModeNote:
        "Each country scan executes live public queries within Cloudflare Workers subrequest budgets (~50–120 deduplicated items on Workers Free Plan, up to 220 in unrestricted Node runtime). Multi-country batches run 1 country per durable job step.",
    },
    inputConstraints: INPUT_CONSTRAINTS,
  };
}

const PlatformEnum = z.enum(SUPPORTED_PLATFORMS);

const NormalizedCountryCode = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .refine((code) => isSupportedCountryCode(code), {
    message:
      "Unsupported or invalid countryCode. Select one of the 50 supported Tier-1 to Tier-4 market codes.",
  });

export const SingleScanRequestSchema = z.object({
  countryCode: NormalizedCountryCode,
  platforms: z
    .array(PlatformEnum)
    .min(1, "Select at least one target platform")
    .max(SUPPORTED_PLATFORMS.length)
    .transform((arr) => Array.from(new Set(arr)))
    .default(["Web / SaaS", "Android", "iOS"]),
  customTopic: z
    .string()
    .trim()
    .max(INPUT_CONSTRAINTS.maxTopicLength, `Topic must be <= ${INPUT_CONSTRAINTS.maxTopicLength} characters`)
    .optional(),
  targetCustomer: z
    .string()
    .trim()
    .max(
      INPUT_CONSTRAINTS.maxCustomerLength,
      `Target customer must be <= ${INPUT_CONSTRAINTS.maxCustomerLength} characters`
    )
    .optional(),
  objective: z
    .string()
    .trim()
    .max(
      INPUT_CONSTRAINTS.maxObjectiveLength,
      `Objective must be <= ${INPUT_CONSTRAINTS.maxObjectiveLength} characters`
    )
    .optional(),
  idempotencyKey: z
    .string()
    .trim()
    .min(4)
    .max(INPUT_CONSTRAINTS.maxIdempotencyKeyLength)
    .optional(),
});

export const BatchScanJobRequestSchema = z.object({
  countryCodes: z
    .array(NormalizedCountryCode)
    .min(1, "Select at least one market")
    .max(
      INPUT_CONSTRAINTS.maxBatchCountries,
      `Batch cannot exceed ${INPUT_CONSTRAINTS.maxBatchCountries} markets`
    )
    .transform((arr) => Array.from(new Set(arr))),
  platforms: z
    .array(PlatformEnum)
    .min(1, "Select at least one target platform")
    .max(SUPPORTED_PLATFORMS.length)
    .transform((arr) => Array.from(new Set(arr)))
    .default(["Web / SaaS", "Android", "iOS"]),
  customTopic: z
    .string()
    .trim()
    .max(INPUT_CONSTRAINTS.maxTopicLength)
    .optional(),
  targetCustomer: z
    .string()
    .trim()
    .max(INPUT_CONSTRAINTS.maxCustomerLength)
    .optional(),
  objective: z
    .string()
    .trim()
    .max(INPUT_CONSTRAINTS.maxObjectiveLength)
    .optional(),
  idempotencyKey: z
    .string()
    .trim()
    .min(4)
    .max(INPUT_CONSTRAINTS.maxIdempotencyKeyLength)
    .optional(),
});

export type ValidatedSingleScanRequest = z.infer<typeof SingleScanRequestSchema>;
export type ValidatedBatchScanJobRequest = z.infer<typeof BatchScanJobRequestSchema>;
