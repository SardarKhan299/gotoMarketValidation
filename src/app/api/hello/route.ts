import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "gtm-validation-engine",
    runtime: "Next.js 15 App Router on Cloudflare Workers (@opennextjs/cloudflare)",
  });
}
