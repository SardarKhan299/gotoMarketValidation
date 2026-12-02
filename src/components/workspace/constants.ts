export const SUPPORTED_PLATFORMS_UI = ["Web / SaaS", "Android", "iOS"] as const;
export type SupportedPlatform = (typeof SUPPORTED_PLATFORMS_UI)[number];

export const UI_CONSTRAINTS = {
  maxTopicLength: 120,
  maxCustomerLength: 120,
  maxObjectiveLength: 200,
  maxIdempotencyKeyLength: 80,
} as const;

export type WizardStep = 1 | 2 | 3 | 4;

export function parseScanPlatforms(platformsJson: string): string[] {
  try {
    return JSON.parse(platformsJson) as string[];
  } catch {
    return [...SUPPORTED_PLATFORMS_UI];
  }
}
