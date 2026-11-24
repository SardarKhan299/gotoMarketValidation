export type SupportedLang =
  | "en"
  | "nl"
  | "de"
  | "fr"
  | "es"
  | "it"
  | "pt"
  | "ja"
  | "ko"
  | "ar"
  | "pl"
  | "tr"
  | "id"
  | "hi"
  | "vi"
  | "th"
  | "ur"
  | "bn"
  | "tl"
  | "sw"
  | "fa"
  | "ne"
  | "am"
  | "ha";

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLang;
  label: string;
  nativeName: string;
  dir: "ltr" | "rtl";
}> = [
  { code: "en", label: "English", nativeName: "English", dir: "ltr" },
  { code: "nl", label: "Dutch", nativeName: "Nederlands", dir: "ltr" },
  { code: "de", label: "German", nativeName: "Deutsch", dir: "ltr" },
  { code: "fr", label: "French", nativeName: "Français", dir: "ltr" },
  { code: "es", label: "Spanish", nativeName: "Español", dir: "ltr" },
  { code: "it", label: "Italian", nativeName: "Italiano", dir: "ltr" },
  { code: "pt", label: "Portuguese", nativeName: "Português", dir: "ltr" },
  { code: "ja", label: "Japanese", nativeName: "日本語", dir: "ltr" },
  { code: "ko", label: "Korean", nativeName: "한국어", dir: "ltr" },
  { code: "ar", label: "Arabic", nativeName: "العربية", dir: "rtl" },
  { code: "pl", label: "Polish", nativeName: "Polski", dir: "ltr" },
  { code: "tr", label: "Turkish", nativeName: "Türkçe", dir: "ltr" },
  { code: "id", label: "Indonesian", nativeName: "Bahasa Indonesia", dir: "ltr" },
  { code: "hi", label: "Hindi", nativeName: "हिन्दी", dir: "ltr" },
  { code: "vi", label: "Vietnamese", nativeName: "Tiếng Việt", dir: "ltr" },
  { code: "th", label: "Thai", nativeName: "ภาษาไทย", dir: "ltr" },
  { code: "ur", label: "Urdu (Tier 3)", nativeName: "اردو", dir: "rtl" },
  { code: "bn", label: "Bengali (Tier 3)", nativeName: "বাংলা", dir: "ltr" },
  { code: "tl", label: "Filipino (Tier 3)", nativeName: "Filipino", dir: "ltr" },
  { code: "sw", label: "Swahili (Tier 3)", nativeName: "Kiswahili", dir: "ltr" },
  { code: "fa", label: "Persian (Tier 4)", nativeName: "فارسی", dir: "rtl" },
  { code: "ne", label: "Nepali (Tier 4)", nativeName: "नेपाली", dir: "ltr" },
  { code: "am", label: "Amharic (Tier 4)", nativeName: "አማርኛ", dir: "ltr" },
  { code: "ha", label: "Hausa (Tier 4)", nativeName: "Hausa", dir: "ltr" },
];

export interface TranslationDict {
  skipToContent: string;
  appTitle: string;
  workspaces: string;
  gdprBadge: string;
  languageLabel: string;

  // Home page
  workspaceEyebrow: string;
  homeTitle: string;
  homeSubtitle: string;
  latestPrefix: string;
  urlsUnit: string;
  tabNewScan: string;
  tabSavedScans: string;
  tabBenchmarks: string;
  stepTargetMarket: string;
  stepPlatformScope: string;
  selectAll: string;
  allPlatforms: string;
  yieldSummary: string;
  runScanBtn: string;
  runningScanBtn: string;
  recentScansTitle: string;
  viewAll: string;
  openBtn: string;
  marketBenchmarkLabel: string;
  tabCostsCpi: string;
  tabSources: string;
  tabScoringRules: string;
  googleSearchCpc: string;
  monthlyLaunch: string;
  iosCpi: string;
  androidCpi: string;
  first1000Installs: string;
  gate2Sprint: string;
  b2bSocialCpm: string;
  localizationSetup: string;
  savedScansTitle: string;
  newScanBtn: string;
  colMarket: string;
  colScanId: string;
  colPlatforms: string;
  colCollected: string;
  colDate: string;
  colReport: string;
  colCountry: string;
  colSearchCpc: string;
  col1000Installs: string;
  colValidationSprint: string;
  colMonthlyBudget: string;
  colAction: string;
  selectBtn: string;
  crossCountryTitle: string;

  // Results page
  scansBreadcrumb: string;
  marketReportSuffix: string;
  topOpportunityKpi: string;
  searchCpcKpi: string;
  mobileCpiKpi: string;
  monthlyLaunchKpi: string;
  tabTop5: string;
  tabCostMatrix: string;
  tabRegister: string;
  tabAuditLog: string;
  rankedListHeading: string;
  rankLabel: string;
  scoreLabel: string;
  pilotPageBtn: string;
  validatePitchBtn: string;
  preparingBtn: string;
  subTabPillars: string;
  subTabSeo: string;
  subTabMobile: string;
  subTabCompetitors: string;
  pillar1: string;
  pillar2: string;
  pillar3: string;
  pillar4: string;
  forcingEvent: string;
  financialStakes: string;
  provenSpend: string;
  zeroCacChannel: string;
  seoKeywordsHeading: string;
  seoBlueprintHeading: string;
  mobileInstallCostsHeading: string;
  monthlyBudgetSplitHeading: string;
  viewPlaybookBtn: string;
  verifiedProblemsTitle: string;
  searchPlaceholder: string;
  allPlatformsOpt: string;
  allClassesOpt: string;
  showNativeBtn: string;
  hideNativeBtn: string;
  prevBtn: string;
  nextBtn: string;
  transparencyAuditTitle: string;
  auditSub1: string;
  auditSub2: string;
  auditSub3: string;
  auditSub4: string;

  // Validation page
  returnToReport: string;
  tabCalculator: string;
  tabMvpScope: string;
  tabTelemetry: string;
  diagnosticHeading: string;
  diagnosticSubheading: string;
  diagnosticOutputLabel: string;
  exposureScoreLabel: string;
  reserveSlotHeading: string;
  reserveSlotSubheading: string;
  workEmailLabel: string;
  joinBtn: string;
  waitlistAdded: string;
  depositTierLabel: string;
  reserveDepositBtn: string;
  depositRecorded: string;
  gate1Pain: string;
  gate2Conv: string;
  depositsLabel: string;
}

export const SUPPORTED_LANG_CODES = new Set<SupportedLang>(
  LANGUAGE_OPTIONS.map((o) => o.code)
);

export function isSupportedLang(value: string | null | undefined): value is SupportedLang {
  return Boolean(value && SUPPORTED_LANG_CODES.has(value as SupportedLang));
}
