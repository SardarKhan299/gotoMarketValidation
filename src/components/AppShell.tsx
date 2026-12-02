"use client";

import React from "react";
import { AnalyticsTracker } from "@/components/AnalyticsTracker";
import { Header } from "@/components/layout/Header";

function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-xs focus:font-semibold focus:text-white"
    >
      Skip to main content
    </a>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AnalyticsTracker />
      <SkipLink />
      <div className="flex min-h-screen flex-col">
        <Header />
        <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-10">
          {children}
        </main>
      </div>
    </>
  );
}
