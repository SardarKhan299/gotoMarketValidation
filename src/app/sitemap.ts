import type { MetadataRoute } from "next";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans, validationPages } from "@/db/schema";
import { COUNTRY_SEO_PROFILES, getSiteUrl } from "@/lib/seo/siteConfig";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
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

  try {
    const db = await getDb();
    const [recentScans, activePages] = await Promise.all([
      db
        .select({ id: scans.id, createdAt: scans.createdAt })
        .from(scans)
        .where(eq(scans.status, "completed"))
        .orderBy(desc(scans.createdAt))
        .limit(50),
      db
        .select({ slug: validationPages.slug })
        .from(validationPages)
        .limit(50),
    ]);

    for (const s of recentScans) {
      entries.push({
        url: `${siteUrl}/results/${s.id}`,
        lastModified: s.createdAt ? new Date(s.createdAt) : now,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    for (const p of activePages) {
      entries.push({
        url: `${siteUrl}/v/${p.slug}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.85,
      });
    }
  } catch {
    // Non-fatal during static analysis when DB is not queried
  }

  return entries;
}
