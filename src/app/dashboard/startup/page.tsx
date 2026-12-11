import type { Metadata } from "next";
import { StartupStudio } from "@/components/startup/StartupStudio";

export const metadata: Metadata = {
  title: "Launch My Startup — AfriGrow Hub",
  description:
    "Save startup projects with country and market details, and keep a written draft assembled from your own answers.",
};

export default function StartupPlanPage() {
  return <StartupStudio />;
}
