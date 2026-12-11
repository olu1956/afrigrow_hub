"use client";

import { useState } from "react";
import { DashboardPageLayout } from "@/components/dashboard/DashboardPageLayout";
import { StartupWizard } from "@/components/journey/StartupWizard";
import { StartupWorkspace } from "@/components/startup/StartupWorkspace";

type StudioTab = "workspace" | "draft";

export function StartupStudio() {
  const [tab, setTab] = useState<StudioTab>("workspace");

  return (
    <DashboardPageLayout
      title="Launch My Startup"
      description="Save one or more startup ideas with the country, customers, and resources you already know. The written draft is still here and is assembled only from what you type. Market research, content, offers, and launch plans are shown as later steps. They are not running on this page yet."
    >
      <div role="tablist" aria-label="Launch My Startup" className="flex flex-wrap gap-2">
        <TabButton
          id="startup-tab-workspace"
          controls="startup-panel-workspace"
          selected={tab === "workspace"}
          onSelect={() => setTab("workspace")}
        >
          Startup workspace
        </TabButton>
        <TabButton
          id="startup-tab-draft"
          controls="startup-panel-draft"
          selected={tab === "draft"}
          onSelect={() => setTab("draft")}
        >
          Written draft
        </TabButton>
      </div>

      {tab === "workspace" ? (
        <div id="startup-panel-workspace" role="tabpanel" aria-labelledby="startup-tab-workspace">
          <StartupWorkspace />
        </div>
      ) : (
        <div id="startup-panel-draft" role="tabpanel" aria-labelledby="startup-tab-draft">
          <StartupWizard embedded />
        </div>
      )}
    </DashboardPageLayout>
  );
}

function TabButton({
  id,
  controls,
  selected,
  onSelect,
  children,
}: {
  id: string;
  controls: string;
  selected: boolean;
  onSelect: () => void;
  children: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="tab"
      aria-selected={selected}
      aria-controls={controls}
      onClick={onSelect}
      className={`rounded-full px-4 py-2 text-sm font-semibold ${
        selected ? "bg-primary text-white" : "border border-border bg-card text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
