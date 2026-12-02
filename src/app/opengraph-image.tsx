import { ImageResponse } from "next/og";

export const alt = "GTM Validation Engine — Country Market Intelligence";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#ffffff",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "24px",
            color: "#93c5fd",
            fontWeight: 600,
          }}
        >
          <span
            style={{
              display: "flex",
              width: "42px",
              height: "42px",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "10px",
              backgroundColor: "#000000",
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8.25" stroke="#ffffff" strokeWidth="1.6" />
              <path
                d="M4.5 12h10.1M12 3.75c2 2.15 3 4.9 3 8.25 0 2.8-.7 5.2-2.1 7.15M12 3.75c-2 2.15-3 4.9-3 8.25 0 1.4.16 2.7.48 3.9"
                stroke="#ffffff"
                strokeLinecap="round"
                strokeWidth="1.35"
              />
              <path
                d="m13 15.5 2.55-2.55 1.8 1.35 3.1-4.05m0 0h-2.8m2.8 0v2.8"
                stroke="#ffffff"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.6"
              />
            </svg>
          </span>
          <span>·</span>
          <span>GTM VALIDATION ENGINE</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "54px", fontWeight: 700, lineHeight: 1.15 }}>
            Country-First Market Intelligence &amp; GTM Cost Engine
          </div>
          <div style={{ fontSize: "26px", color: "#cbd5e1", lineHeight: 1.4 }}>
            150–200 verified regional problems · Deterministic 0–100 Kill-Switch Scoring · SEO Ranking Costs &amp; Mobile App CPI Benchmarks
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "32px",
            fontSize: "20px",
            color: "#e2e8f0",
            borderTop: "1px solid #334155",
            paddingTop: "24px",
          }}
        >
          <span>NL · DE · UK · US · AE</span>
          <span>16 Languages (LTR + RTL)</span>
          <span>Gate 1–3 Validation Pages</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
