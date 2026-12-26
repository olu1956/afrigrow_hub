import type { Metadata } from "next";
import { CashRiskCalculator } from "@/components/funding/CashRiskCalculator";

export const metadata: Metadata = {
  title: "Cash & risk calculator — AfriGrow Hub",
  description:
    "Stress-test cash runway, grants versus credit, margins, and FX beside your funding-readiness checklist.",
};

export default function FundingRiskPage() {
  return <CashRiskCalculator />;
}
