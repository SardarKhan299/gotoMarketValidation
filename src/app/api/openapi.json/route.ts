import { NextResponse } from "next/server";
import { ALL_COUNTRY_CODES } from "@/db/seedCountryPacks";
import { SUPPORTED_PLATFORMS } from "@/lib/capabilities/markets";
import { getSiteUrl } from "@/lib/seo/siteConfig";

export function GET() {
  const siteUrl = getSiteUrl();

  return NextResponse.json(
    {
      openapi: "3.1.0",
      info: {
        title: "GTM Validation Engine API",
        version: "2.0.0",
        description:
          "Country-first market intelligence API across 50 Tier-1 to Tier-4 markets for live public problem harvesting, deterministic 0–100 Kill-Switch scoring (v1.0.0), durable multi-country research jobs, workspace isolation, and planning benchmark modeling.",
      },
      servers: [{ url: siteUrl }],
      paths: {
        "/api/capabilities": {
          get: {
            summary:
              "Return authoritative 50-country capability configuration, supported platforms, providers, and runtime limits",
            responses: { "200": { description: "Authoritative capability manifest" } },
          },
        },
        "/api/scans": {
          get: {
            summary: "List recent workspace scans, jobs, and all Tier-1 to Tier-4 market configurations",
            responses: { "200": { description: "Workspace scans, jobs, and 50-country catalog" } },
          },
          post: {
            summary: "Run a validated live problem scan for one of the 50 supported countries",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["countryCode"],
                    properties: {
                      countryCode: {
                        type: "string",
                        enum: ALL_COUNTRY_CODES,
                      },
                      platforms: {
                        type: "array",
                        items: {
                          type: "string",
                          enum: [...SUPPORTED_PLATFORMS],
                        },
                      },
                      customTopic: { type: "string", maxLength: 120 },
                      targetCustomer: { type: "string", maxLength: 120 },
                      objective: { type: "string", maxLength: 200 },
                      idempotencyKey: { type: "string", maxLength: 80 },
                    },
                  },
                },
              },
            },
            responses: {
              "200": { description: "Completed or deduplicated live scan summary" },
              "400": { description: "Unsupported country, platform, or invalid input" },
              "403": { description: "Read-only client role cannot start scans" },
            },
          },
        },
        "/api/jobs": {
          get: {
            summary: "List durable multi-country research jobs in the active workspace",
            responses: { "200": { description: "Array of workspace research jobs" } },
          },
          post: {
            summary: "Create or reuse an idempotent durable multi-country research job (1–50 markets)",
            requestBody: {
              required: true,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    required: ["countryCodes"],
                    properties: {
                      countryCodes: {
                        type: "array",
                        minItems: 1,
                        maxItems: 50,
                        items: { type: "string", enum: ALL_COUNTRY_CODES },
                      },
                      platforms: {
                        type: "array",
                        items: { type: "string", enum: [...SUPPORTED_PLATFORMS] },
                      },
                      customTopic: { type: "string", maxLength: 120 },
                      targetCustomer: { type: "string", maxLength: 120 },
                      objective: { type: "string", maxLength: 200 },
                      idempotencyKey: { type: "string", maxLength: 80 },
                    },
                  },
                },
              },
            },
            responses: {
              "201": { description: "Created research job" },
              "200": { description: "Deduplicated existing research job" },
            },
          },
        },
        "/api/jobs/{jobId}": {
          get: {
            summary: "Retrieve persisted research job status and per-country progress",
            responses: { "200": { description: "Job state and country items" } },
          },
          post: {
            summary: "Advance next country step, cancel job, or retry failed country items",
            responses: { "200": { description: "Updated job state" } },
          },
        },
        "/api/scans/{scanId}": {
          get: {
            summary:
              "Fetch Top 5 opportunities, planning benchmarks, and 5-part transparency report (supports ?share= token)",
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
                schema: { type: "string", enum: ["json", "csv"] },
              },
              {
                name: "share",
                in: "query",
                schema: { type: "string" },
              },
            ],
            responses: {
              "200": { description: "Full scan report" },
              "403": { description: "Unauthorized workspace or expired/revoked share token" },
            },
          },
          delete: {
            summary: "Delete a saved scan (workspace owner/admin only)",
            responses: { "200": { description: "Deleted confirmation" } },
          },
        },
        "/api/scans/{scanId}/shares": {
          get: { summary: "List expiring client share links for a scan" },
          post: { summary: "Create an expiring read-only client share link" },
          delete: { summary: "Revoke an existing share link" },
        },
        "/api/scans/{scanId}/feasibility": {
          get: {
            summary:
              "Get Zero-Cost 3-of-4 Feasibility Gate evaluations and pre-filled verification links for Top-5 candidates",
          },
          post: {
            summary:
              "Persist manual verification figures and optionally refresh live iTunes Search API + proxy signals",
          },
        },
        "/api/trending": {
          get: {
            summary:
              "Live regional trending topics (Google Trends RSS), top apps & games (Apple App Store RSS), and rising websites/SaaS (Show HN & GitHub)",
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
