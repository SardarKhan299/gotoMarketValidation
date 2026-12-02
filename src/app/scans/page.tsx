import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { SavedScansPageClient } from "@/components/workspace/pages/SavedScansPageClient";
import { loadWorkspaceData } from "@/lib/workspace/loadWorkspaceData";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved Scans",
  robots: { index: false, follow: false },
};

export default async function SavedScansPage() {
  const { scans, role, loadError } = await loadWorkspaceData();
  return (
    <div className="space-y-6">
      <PageHeader title="Saved Scans" description="Every scan in this workspace. Open a report or download finished scans as CSV." />
      <SavedScansPageClient initialScans={scans} role={role} loadError={loadError} />
    </div>
  );
}
