import type { MetadataRoute } from "next";
import { COUNTRY_SEO_PROFILES, getSiteUrl } from "@/lib/seo/siteConfig";

/**
 * Public sitemap exposing only indexable marketing, legal, and 50-country SEO brief routes.
 * Private workspace scans (/results/[scanId]) and pilot pages (/v/[slug]) are intentionally excluded.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const now = new Date();

  return [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/markets`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    ...Object.values(COUNTRY_SEO_PROFILES).map((profile) => ({
      url: `${siteUrl}/markets/${profile.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
  ];
}
