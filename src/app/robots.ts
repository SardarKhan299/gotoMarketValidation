import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo/siteConfig";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/markets/",
          "/results/",
          "/v/",
          "/llms.txt",
          "/llms-full.txt",
          "/.well-known/",
          "/api/openapi.json",
        ],
        disallow: ["/api/"],
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "GPTBot",
          "PerplexityBot",
          "ClaudeBot",
          "Google-Extended",
        ],
        allow: [
          "/",
          "/markets/",
          "/results/",
          "/v/",
          "/llms.txt",
          "/llms-full.txt",
          "/.well-known/",
          "/api/openapi.json",
        ],
        disallow: ["/api/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
