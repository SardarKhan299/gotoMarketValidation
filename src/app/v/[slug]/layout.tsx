import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { top5Candidates, validationPages } from "@/db/schema";
import { buildHreflangAlternates, getSiteUrl } from "@/lib/seo/siteConfig";
import type { LandingPageCopy } from "@/lib/engine/pitchKitGenerator";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const siteUrl = getSiteUrl();

  try {
    const db = await getDb();
    const [page] = await db
      .select()
      .from(validationPages)
      .where(eq(validationPages.slug, slug))
      .limit(1);

    if (page) {
      let landingCopy: LandingPageCopy | null = null;
      try {
        landingCopy = JSON.parse(page.landingCopyJson) as LandingPageCopy;
      } catch {
        landingCopy = null;
      }

      const [candidate] = await db
        .select()
        .from(top5Candidates)
        .where(eq(top5Candidates.id, page.candidateId))
        .limit(1);

      const title = landingCopy?.h1Headline || candidate?.problemTitle || slug;
      const description =
        landingCopy?.subheadline ||
        candidate?.valueProposition ||
        "Interactive exposure diagnostic calculator and early-access pilot validation.";

      return {
        title,
        description,
        keywords: [
          slug.replace(/-/g, " "),
          candidate?.problemTitle.toLowerCase() ?? "saas pilot",
          "exposure diagnostic calculator",
          "early access pilot",
        ],
        alternates: {
          canonical: `${siteUrl}/v/${slug}`,
          languages: buildHreflangAlternates(`/v/${slug}`),
        },
        openGraph: {
          title,
          description,
          url: `${siteUrl}/v/${slug}`,
          type: "website",
        },
      };
    }
  } catch {
    // Fallback
  }

  return {
    title: slug.replace(/-/g, " "),
    alternates: { canonical: `${siteUrl}/v/${slug}` },
  };
}

export default async function ValidationPageLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const siteUrl = getSiteUrl();
  let jsonLd: Record<string, unknown> | null = null;

  try {
    const db = await getDb();
    const [page] = await db
      .select()
      .from(validationPages)
      .where(eq(validationPages.slug, slug))
      .limit(1);

    if (page) {
      const landingCopy = JSON.parse(page.landingCopyJson) as LandingPageCopy;
      jsonLd = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: landingCopy.h1Headline,
        description: landingCopy.subheadline,
        applicationCategory: "BusinessApplication",
        url: `${siteUrl}/v/${slug}`,
        offers: {
          "@type": "Offer",
          price: (page.depositCents / 100).toFixed(2),
          priceCurrency: "EUR",
          availability: "https://schema.org/PreOrder",
        },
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
