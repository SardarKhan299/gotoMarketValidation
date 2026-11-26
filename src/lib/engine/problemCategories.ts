export type ProblemCategoryId =
  | "tax_einvoicing"
  | "accounting_payroll"
  | "privacy_regulatory"
  | "billing_payments"
  | "mobile_reliability"
  | "workforce_contractors"
  | "energy_logistics"
  | "consumer_civic"
  | "saas_devtools"
  | "macro_trends";

export interface ProblemCategoryMeta {
  id: ProblemCategoryId;
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
}

export const PROBLEM_CATEGORIES: Record<ProblemCategoryId, ProblemCategoryMeta> = {
  tax_einvoicing: {
    id: "tax_einvoicing",
    label: "Tax, VAT & E-Invoicing",
    shortLabel: "Tax & E-Invoicing",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    description: "VAT/GST/IRS/HMRC filings, mandatory e-invoicing, fiscal deadlines & tax compliance friction.",
  },
  accounting_payroll: {
    id: "accounting_payroll",
    label: "Accounting, Payroll & Ops",
    shortLabel: "Accounting & Payroll",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-800",
    description: "Bookkeeping reconciliation, payroll calculations, receipt capture & spreadsheet bottlenecks.",
  },
  privacy_regulatory: {
    id: "privacy_regulatory",
    label: "Privacy, GDPR & Legal",
    shortLabel: "Privacy & Legal",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
    description: "GDPR/DSGVO/DPDP/HIPAA mandates, app store SDK policies, audits & statutory enforcement.",
  },
  billing_payments: {
    id: "billing_payments",
    label: "Subscriptions & Billing",
    shortLabel: "Billing & Payments",
    badgeClass: "border-violet-200 bg-violet-50 text-violet-800",
    description: "Subscription traps, cancellation friction, auto-renewal disputes, refunds & payment errors.",
  },
  mobile_reliability: {
    id: "mobile_reliability",
    label: "Mobile App & OS Friction",
    shortLabel: "Mobile & OS UX",
    badgeClass: "border-cyan-200 bg-cyan-50 text-cyan-800",
    description: "1-2 star mobile crashes, login/eID auth failures, sync bugs & post-update OS utility gaps.",
  },
  workforce_contractors: {
    id: "workforce_contractors",
    label: "Workforce & Contractors",
    shortLabel: "Workforce & HR",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-800",
    description: "Contractor classification (IR35/Wet DBA/ZZP), hiring compliance, labor shortages & ops.",
  },
  energy_logistics: {
    id: "energy_logistics",
    label: "Energy & Supply Logistics",
    shortLabel: "Energy & Logistics",
    badgeClass: "border-teal-200 bg-teal-50 text-teal-800",
    description: "Smart meter/solar tariffs, grid constraints, shipping delays, construction & fleet logistics.",
  },
  consumer_civic: {
    id: "consumer_civic",
    label: "Consumer & Watchdogs",
    shortLabel: "Consumer & Civic",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
    description: "Consumer watchdogs, Ombudsman complaints, banking/telecom disputes & civic service gaps.",
  },
  saas_devtools: {
    id: "saas_devtools",
    label: "SaaS & Dev Workflows",
    shortLabel: "SaaS & Workflows",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-800",
    description: "Incumbent SaaS alternatives, B2B workflow automation, developer tooling & API gaps.",
  },
  macro_trends: {
    id: "macro_trends",
    label: "Macro & Market Statistics",
    shortLabel: "Macro & Stats",
    badgeClass: "border-stone-300 bg-stone-100 text-stone-800",
    description: "1M/3M/6M economic strain, infrastructure data & official national statistical portals.",
  },
};

/**
 * Strips leading source/domain bracket tags like "[reddit.com]" or "[Step 1 · ...]"
 * so classification reflects the actual problem text rather than scraper domain tags.
 */
export function stripBracketPrefixes(text: string): string {
  return text.replace(/^(?:\[[^\]]+\]\s*)+/g, "").trim();
}

/**
 * Deterministically maps any live evidence item or opportunity cluster into one of
 * 10 standardized GTM problem categories using strict word boundaries to prevent
 * false substring matches (e.g. "motorola" -> "ato" or "first" -> "irs").
 */
export function classifyProblemCategory(input: {
  themeSlug?: string | null;
  text?: string | null;
  platform?: string | null;
  evidenceClass?: string | null;
}): ProblemCategoryMeta {
  const slug = (input.themeSlug ?? "").toLowerCase();
  const cleanText = stripBracketPrefixes(input.text ?? "").toLowerCase();
  const combined = `${slug} ${cleanText}`;

  // 1. Macro & Open Gov Stats
  if (
    slug.includes("-macro-") ||
    slug.endsWith("-open-government-statistics") ||
    /\b(inflation|cost of living|gdp|cpi|open government|national statistics|world bank|census|statistical office)\b/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.macro_trends;
  }

  // 2. Tax, VAT & E-Invoicing (strict word boundaries)
  if (
    slug.includes("tax-filing") ||
    slug.includes("invoicing-e-billing") ||
    /\b(tax|taxes|vat|gst|hst|bas|irs|hmrc|cra|ato|belastingdienst|skatteverket|altinn|iras|fta|e-?invoice|e-?invoicing|e-?rechnung|verifactu|aeat|fatturazione|peppol|zatca|fatoora|cfdi|ksef|jpk_?vat|1099|self-?assessment|btw|steuern|impots)\b|(インボイス制度|確定申告|消費税|電子帳簿|請求書|電子세금계산서|부가세)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.tax_einvoicing;
  }

  // 3. Accounting, Payroll & Bookkeeping
  if (
    slug.includes("bookkeeping-payroll") ||
    /\b(bookkeeping|accounting|payroll|reconciliation|ledger|expense report|quickbooks|xero|fortnox|moneybird|receipt scanning|payslip|salary slip)\b|(会計|経理|給与|勤怠)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.accounting_payroll;
  }

  // 4. Privacy, GDPR & Regulatory Enforcement
  if (
    slug.includes("privacy-regulatory") ||
    /\b(gdpr|avg|dsgvo|rgpd|hipaa|pipeda|pdpa|dpdp|ndsg|privacy law|data protection|compliance fine|regulatory penalty|policy center|review guidelines|eur-lex|abmahnung|ico fine|consent banner)\b|(個人情報保護|プライバシー)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.privacy_regulatory;
  }

  // 5. Subscriptions, Billing & Payments
  if (
    slug.includes("subscription-billing") ||
    /\b(subscription|auto-?renewal|cancel plan|cancellation|billing dispute|overcharged|refund|hidden fee|payment failed|chargeback|iap pricing|pricing tier)\b|(解約|サブスク|返金)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.billing_payments;
  }

  // 6. Workforce & Contractors
  if (
    slug.includes("contractor-classification") ||
    /\b(ir35|wet dba|scheinselbst|contractor|freelancer|zzp|sole trader|auto-entrepreneur|workforce|onboarding|shift scheduling|labor shortage|skills shortage)\b|(フリーランス|個人事業主)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.workforce_contractors;
  }

  // 7. Energy & Supply Logistics
  if (
    slug.includes("energy-tariff") ||
    /\b(solar|smart meter|saldering|teruglever|energy tariff|ev charger|electric grid|energy transition|supply chain|inland shipping|logistics|freight|drought|traffic congestion)\b|(太陽光|電気料金|スマートメーター)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.energy_logistics;
  }

  // 8. Consumer Protection & Civic Portals
  if (
    slug.includes("consumer-civic") ||
    slug.includes("consumer-disputes-watchdogs") ||
    slug.endsWith("-consumer-complaints-watchdogs") ||
    slug.endsWith("-entrepreneur-civic-portals") ||
    /\b(ombudsman|watchdog|consumer complaint|consumer protection|trustpilot|scam|fraud|dispute resolution|petition|small business complaint)\b/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.consumer_civic;
  }

  // Explicit SaaS / Dev Workflows slug check before platform fallback
  if (slug.includes("saas-devtools") || slug.includes("saas-workflow")) {
    return PROBLEM_CATEGORIES.saas_devtools;
  }

  // 9. Mobile App & OS Reliability
  if (
    slug.includes("mobile-reliability") ||
    slug.includes("mobile-app-auth") ||
    slug.includes("app-reliability") ||
    input.platform === "iOS" ||
    input.platform === "Android" ||
    /\b(1★|2★|crash|crashing|freeze|frozen|login fail|sync error|bankid|mitid|digid|battery drain|1-star|2-star|app bug|update broke)\b|(不具合|クラッシュ|ログイン|エラー)/i.test(
      combined
    )
  ) {
    return PROBLEM_CATEGORIES.mobile_reliability;
  }

  // 10. SaaS & Dev Workflows (or Class C macro fallback)
  if (input.evidenceClass === "C") {
    return PROBLEM_CATEGORIES.macro_trends;
  }

  return PROBLEM_CATEGORIES.saas_devtools;
}
