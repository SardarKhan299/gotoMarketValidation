import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { scans, top5Candidates } from "@/db/schema";
import { buildHreflangAlternates, getSiteUrl } from "@/lib/seo/siteConfig";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ scanId: string }>;
}): Promise<Metadata> {
  const { scanId } = await params;
  const siteUrl = getSiteUrl();

  try {
    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (scan) {
      const title = `${scan.countryName} (${scan.countryCode}) Market Validation Report — ${scan.totalCollected} Problems`;
      const description = `Verified ${scan.countryName} (${scan.countryCode}) SaaS & mobile app opportunity scan with ${scan.totalCollected} problems, Top 5 ranked candidates, SEO keyword ranking costs, and mobile CPI benchmarks.`;

      return {
        title,
        description,
        keywords: [
          `${scan.countryName.toLowerCase()} saas opportunities`,
          `${scan.countryName.toLowerCase()} market validation report`,
          `${scan.countryCode.toLowerCase()} mobile app cpi`,
          "gtm validation report",
        ],
        alternates: {
          canonical: `${siteUrl}/results/${scan.id}`,
          languages: buildHreflangAlternates(`/results/${scan.id}`),
        },
        openGraph: {
          title,
          description,
          url: `${siteUrl}/results/${scan.id}`,
          type: "article",
        },
      };
    }
  } catch {
    // Fallback metadata below
  }

  return {
    title: `Scan Report ${scanId}`,
    alternates: { canonical: `${siteUrl}/results/${scanId}` },
  };
}

export default async function ScanResultsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ scanId: string }>;
}) {
  const { scanId } = await params;
  const siteUrl = getSiteUrl();
  let jsonLd: Record<string, unknown> | null = null;

  try {
    const db = await getDb();
    const [scan] = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
    if (scan) {
      const candidates = await db
        .select()
        .from(top5Candidates)
        .where(eq(top5Candidates.scanId, scanId))
        .orderBy(asc(top5Candidates.rank));

      jsonLd = {
        "@context": "https://schema.org",
        "@type": "Dataset",
        name: `${scan.countryName} (${scan.countryCode}) Market Intelligence Report`,
        description: `${scan.totalCollected} verified country-locked problems and Top ${candidates.length} scored opportunities in ${scan.countryName}.`,
        url: `${siteUrl}/results/${scan.id}`,
        spatialCoverage: scan.countryName,
        datePublished: scan.createdAt,
        hasPart: candidates.map((c) => ({
          "@type": "CreativeWork",
          position: c.rank,
          name: c.problemTitle,
          description: c.valueProposition,
        })),
      };
    }
  } catch {
    // Non-fatal
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {children}
    </>
  );
}
