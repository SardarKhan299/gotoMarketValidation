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
          <span>GV</span>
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
