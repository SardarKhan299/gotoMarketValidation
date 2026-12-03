import { NextResponse } from "next/server";
import { MARKET_CAPABILITY_BY_CODE } from "@/lib/capabilities/markets";
import {
  fetchRegionalTrends,
  resolveCountryFromIsoOrCode,
} from "@/lib/trending/regionalTrends";
import { sanitizePublicError } from "@/lib/security/session";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawCountryParam = url.searchParams.get("country")?.trim();

    let detectedFromHeader = false;
    let market = null;

    if (rawCountryParam) {
      market = resolveCountryFromIsoOrCode(rawCountryParam);
      if (!market) {
        return NextResponse.json(
          {
            error:
              "Unsupported country code. Select one of the 50 supported Tier-1 to Tier-4 markets.",
          },
          { status: 400 }
        );
      }
    } else {
      const cfCountry =
        request.headers.get("cf-ipcountry") ||
        request.headers.get("x-vercel-ip-country") ||
        request.headers.get("x-country-code");
      const resolvedHeader = resolveCountryFromIsoOrCode(cfCountry);
      if (resolvedHeader) {
        market = resolvedHeader;
        detectedFromHeader = true;
      } else {
        market = MARKET_CAPABILITY_BY_CODE.US;
      }
    }

    const payload = await fetchRegionalTrends({
      market,
      detectedFromHeader,
    });

    const cacheControl = rawCountryParam
      ? "public, s-maxage=1800, stale-while-revalidate=3600"
      : "private, max-age=300";

    return NextResponse.json(payload, {
      headers: { "Cache-Control": cacheControl },
    });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizePublicError(error, "Failed to load regional trends") },
      { status: 500 }
    );
  }
}
