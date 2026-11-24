import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GTM Validation Engine — Country Market Intelligence",
    short_name: "GTM Engine",
    description:
      "Country-locked problem discovery, deterministic 0–100 scoring, SEO keyword ranking costs, and mobile CPI economics.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f172a",
    lang: "en",
  };
}
