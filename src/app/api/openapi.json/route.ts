import { NextResponse } from "next/server";
import { ALL_COUNTRY_CODES } from "@/db/seedCountryPacks";
import { getSiteUrl } from "@/lib/seo/siteConfig";

export function GET() {
  const siteUrl = getSiteUrl();

  return NextResponse.json(
    {
      openapi: "3.1.0",
      info: {
        title: "GTM Validation Engine API",
        version: "1.0.0",
        description:
          "Country-first market intelligence API for harvesting 150–200 country-locked problems, deterministic 0–100 Kill-Switch scoring, SEO keyword cost modeling, and mobile CPI benchmarks.",
      },
      servers: [{ url: siteUrl }],
      paths: {
        "/api/scans": {
          get: {
            summary: "List recent country market intelligence scans",
            responses: { "200": { description: "Array of scans" } },
          },
          post: {
            summary: "Run a live on-the-go problem scan for any Tier-1 or Tier-2 country",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      countryCode: {
                        type: "string",
                        enum: ALL_COUNTRY_CODES,
                      },
                      platforms: {
                        type: "array",
                        items: {
                          type: "string",
                          enum: ["Web / SaaS", "Android", "iOS"],
                        },
                      },
                      customTopic: {
                        type: "string",
                        description: "Optional niche/industry topic for live search",
                      },
                    },
                  },
                },
              },
            },
            responses: { "200": { description: "Completed live scan summary" } },
          },
        },
        "/api/scans/auto-tier1": {
          post: {
            summary: "Automate live problem discovery across multiple Tier-1 & Tier-2 countries",
            requestBody: {
              required: false,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      countryCodes: {
                        type: "array",
                        items: { type: "string", enum: ALL_COUNTRY_CODES },
                      },
                      platforms: {
                        type: "array",
                        items: { type: "string", enum: ["Web / SaaS", "Android", "iOS"] },
                      },
                      customTopic: { type: "string" },
                    },
                  },
                },
              },
            },
            responses: { "200": { description: "Automated Tier-1 batch live scan results" } },
          },
        },
        "/api/scans/{scanId}": {
          get: {
            summary:
              "Fetch Top 5 opportunities, SEO & mobile CPI economics, and 5-part transparency report",
            parameters: [
              {
                name: "scanId",
                in: "path",
                required: true,
                schema: { type: "string" },
              },
              {
                name: "format",
                in: "query",
                schema: { type: "string", enum: ["json", "markdown", "csv"] },
              },
            ],
            responses: { "200": { description: "Full scan report" } },
          },
        },
      },
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}
