"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const SESSION_KEY = "gtm_analytics_session_id";
const UTM_KEY = "gtm_analytics_utm";
const SECTION_KEY = "gtm_analytics_active_section";

export interface UtmAttribution {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent?: string;
}

function getOrCreateSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = `sess_${crypto.randomUUID().slice(0, 12)}`;
    window.sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return "sess_anonymous";
  }
}

export function getStoredUtm(): UtmAttribution {
  try {
    const params = new URLSearchParams(window.location.search);
    const src = params.get("utm_source");
    const med = params.get("utm_medium");
    const cmp = params.get("utm_campaign");
    const cnt = params.get("utm_content");

    if (src || med || cmp) {
      const next: UtmAttribution = {
        utmSource: src || "direct",
        utmMedium: med || "cpc",
        utmCampaign: cmp || "none",
        ...(cnt ? { utmContent: cnt } : {}),
      };
      window.sessionStorage.setItem(UTM_KEY, JSON.stringify(next));
      return next;
    }

    const saved = window.sessionStorage.getItem(UTM_KEY);
    if (saved) {
      return JSON.parse(saved) as UtmAttribution;
    }
  } catch {
    // Ignore storage read errors
  }

  return {
    utmSource: "direct",
    utmMedium: "organic",
    utmCampaign: "none",
  };
}

function detectClientDeviceHint(): "Mobile" | "Tablet" | "Desktop" {
  try {
    const w = window.innerWidth;
    if (w > 0 && w < 640) return "Mobile";
    if (w >= 640 && w < 1024 && navigator.maxTouchPoints > 0) return "Tablet";
  } catch {
    // Ignore
  }
  return "Desktop";
}

function detectLocaleCountryFallback(): string | undefined {
  try {
    const locale = navigator.language || "";
    const match = locale.match(/^[a-z]{2,3}-([A-Za-z]{2})$/);
    if (match?.[1]) return match[1].toUpperCase();
  } catch {
    // Ignore
  }
  return undefined;
}

export function setActiveAnalyticsSection(section: string) {
  try {
    window.sessionStorage.setItem(SECTION_KEY, section);
  } catch {
    // Ignore
  }
}

export async function trackAppEvent(input: {
  route?: string;
  section?: string;
  eventType:
    | "page_view"
    | "heartbeat"
    | "tab_switch"
    | "scan_run"
    | "waitlist_signup"
    | "stripe_deposit";
  durationSeconds?: number;
}) {
  if (typeof window === "undefined") return;
  const sessionId = getOrCreateSessionId();
  const utm = getStoredUtm();
  const route = input.route ?? window.location.pathname;
  const section =
    input.section ??
    (window.sessionStorage.getItem(SECTION_KEY) || "overview");
  const uiLang = (document.documentElement.lang || "en").toLowerCase();

  try {
    await fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        sessionId,
        route,
        section,
        eventType: input.eventType,
        durationSeconds: input.durationSeconds ?? 0,
        countryCode: detectLocaleCountryFallback(),
        deviceHint: detectClientDeviceHint(),
        uiLang,
        utmSource: utm.utmSource,
        utmMedium: utm.utmMedium,
        utmCampaign: utm.utmCampaign,
        utmContent: utm.utmContent,
        referrer: document.referrer || undefined,
      }),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export function AnalyticsTracker() {
  const pathname = usePathname();
  const lastPingRef = useRef<number>(Date.now());

  useEffect(() => {
    const activeRoute = pathname || "/";
    lastPingRef.current = Date.now();
    let initialSection = "overview";
    try {
      const currentSec = window.sessionStorage.getItem(SECTION_KEY) || "overview";
      initialSection =
        activeRoute === "/" && !currentSec.startsWith("tab:")
          ? "overview"
          : activeRoute.startsWith("/results/") && !currentSec.startsWith("results_")
            ? "results_opportunities_pillars"
            : activeRoute.startsWith("/v/") && !currentSec.startsWith("validation_")
              ? "validation_calculator"
              : currentSec;
      window.sessionStorage.setItem(SECTION_KEY, initialSection);
    } catch {
      // Ignore storage errors
    }

    void trackAppEvent({
      route: activeRoute,
      section: initialSection,
      eventType: "page_view",
      durationSeconds: 0,
    });

    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      const elapsed = Math.min(60, Math.max(1, Math.round((now - lastPingRef.current) / 1000)));
      lastPingRef.current = now;
      void trackAppEvent({
        route: activeRoute,
        eventType: "heartbeat",
        durationSeconds: elapsed,
      });
    }, 10000);

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        const now = Date.now();
        const elapsed = Math.min(120, Math.max(1, Math.round((now - lastPingRef.current) / 1000)));
        lastPingRef.current = now;
        void trackAppEvent({
          route: activeRoute,
          eventType: "heartbeat",
          durationSeconds: elapsed,
        });
      } else {
        lastPingRef.current = Date.now();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      const now = Date.now();
      const residual = Math.min(60, Math.round((now - lastPingRef.current) / 1000));
      if (residual >= 2) {
        void trackAppEvent({
          route: activeRoute,
          eventType: "heartbeat",
          durationSeconds: residual,
        });
      }
    };
  }, [pathname]);

  return null;
}
