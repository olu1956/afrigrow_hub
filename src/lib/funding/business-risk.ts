export type BusinessPillarSlug =
  | "runway"
  | "capital-mix"
  | "performance"
  | "fx-cross-border";

export type CalculatorCurrencyCode =
  | "USD"
  | "GBP"
  | "EUR"
  | "NGN"
  | "KES"
  | "GHS"
  | "ZAR";

export type CalculatorCurrency = {
  code: CalculatorCurrencyCode;
  symbol: string;
  locale: string;
  rateFromUsd: number;
};

/** Fixed display rates from the original analyzer. Not live FX. */
export const CALCULATOR_CURRENCIES: Record<CalculatorCurrencyCode, CalculatorCurrency> = {
  USD: { code: "USD", symbol: "$", locale: "en-US", rateFromUsd: 1 },
  GBP: { code: "GBP", symbol: "£", locale: "en-GB", rateFromUsd: 0.79 },
  EUR: { code: "EUR", symbol: "€", locale: "en-IE", rateFromUsd: 0.92 },
  NGN: { code: "NGN", symbol: "₦", locale: "en-NG", rateFromUsd: 1550 },
  KES: { code: "KES", symbol: "KSh", locale: "en-KE", rateFromUsd: 129 },
  GHS: { code: "GHS", symbol: "GH₵", locale: "en-GH", rateFromUsd: 15.5 },
  ZAR: { code: "ZAR", symbol: "R", locale: "en-ZA", rateFromUsd: 18.2 },
};

export const CALCULATOR_CURRENCY_ORDER: CalculatorCurrencyCode[] = [
  "USD",
  "GBP",
  "EUR",
  "NGN",
  "KES",
  "GHS",
  "ZAR",
];

export function isCalculatorCurrencyCode(code: string): code is CalculatorCurrencyCode {
  return code in CALCULATOR_CURRENCIES;
}

export function defaultCalculatorCurrencyCode(
  businessCurrencyCode: string,
): CalculatorCurrencyCode {
  return isCalculatorCurrencyCode(businessCurrencyCode) ? businessCurrencyCode : "USD";
}

export function rescaleCashAmount(
  value: number,
  from: CalculatorCurrencyCode,
  to: CalculatorCurrencyCode,
): number {
  if (from === to) return value;
  const factor =
    CALCULATOR_CURRENCIES[to].rateFromUsd / CALCULATOR_CURRENCIES[from].rateFromUsd;
  const scaled = value * factor;
  if (scaled >= 1_000_000) return Math.round(scaled / 50_000) * 50_000;
  if (scaled >= 10_000) return Math.round(scaled / 500) * 500;
  return Math.round(scaled / 50) * 50;
}

export type BusinessRiskLevel = "Low" | "Moderate" | "Elevated" | "High";

export interface BusinessSubProfile {
  id: string;
  name: string;
  code: string;
  riskLevel: BusinessRiskLevel;
  riskScore: number;
  revenueVolatility: number;
  expectedMonthlyGrowth: number;
  grossMarginPct: number;
  fxCostExposurePct: number;
  debtServiceRatioPct: number;
  typicalRunwayTargetMonths: number;
  profileNote: string;
  summary: string;
}

export interface BusinessRiskDimension {
  label: string;
  score: number;
  detail: string;
}

export interface QuarterlyBenchmark {
  quarter: string;
  operatingMarginPct: number;
}

export interface BusinessPillar {
  slug: BusinessPillarSlug;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  riskLevel: BusinessRiskLevel;
  riskScore: number;
  revenueVolatility: number;
  expectedMonthlyGrowth: number;
  grossMarginPct: number;
  typicalBreakEvenLabel: string;
  financingFocus: string;
  accentHex: string;
  subProfiles: BusinessSubProfile[];
  riskDimensions: BusinessRiskDimension[];
  quarterlyBenchmarks: QuarterlyBenchmark[];
  actionGuidance: string[];
}

export const BUSINESS_PILLARS: Record<BusinessPillarSlug, BusinessPillar> = {
  runway: {
    slug: "runway",
    name: "Cash & Runway",
    shortName: "Runway",
    tagline: "Startup survival buffer, burn rate and break-even stress testing",
    description:
      "See how long starting cash lasts under slower sales, rising operating costs, and delayed customer payments.",
    riskLevel: "Moderate",
    riskScore: 4.4,
    revenueVolatility: 16.5,
    expectedMonthlyGrowth: 5.5,
    grossMarginPct: 62,
    typicalBreakEvenLabel: "8–16 months",
    financingFocus: "Founder seed, pre-revenue grants and lean working capital",
    accentHex: "#0f6b4a",
    subProfiles: [
      {
        id: "lean-startup",
        name: "Lean Bootstrapped Startup",
        code: "LEAN-BOOT",
        riskLevel: "Moderate",
        riskScore: 4.4,
        revenueVolatility: 16.5,
        expectedMonthlyGrowth: 5.5,
        grossMarginPct: 68,
        fxCostExposurePct: 18,
        debtServiceRatioPct: 0,
        typicalRunwayTargetMonths: 12,
        profileNote: "0% debt · Flexible founder burn",
        summary:
          "Early-stage venture funded by founder savings or micro-grants, keeping fixed rent and payroll minimal until product-market fit.",
      },
      {
        id: "b2b-services",
        name: "B2B Services & Agency SME",
        code: "B2B-SVC",
        riskLevel: "Low",
        riskScore: 3.1,
        revenueVolatility: 13.0,
        expectedMonthlyGrowth: 4.2,
        grossMarginPct: 74,
        fxCostExposurePct: 12,
        debtServiceRatioPct: 2,
        typicalRunwayTargetMonths: 9,
        profileNote: "30–60d invoice lag · High margin",
        summary:
          "Consulting, logistics, or digital services where the main liquidity hazard is delayed corporate invoice settlement.",
      },
      {
        id: "inventory-retail",
        name: "Inventory-Heavy Retail / Agro SME",
        code: "INV-SME",
        riskLevel: "Elevated",
        riskScore: 6.2,
        revenueVolatility: 23.0,
        expectedMonthlyGrowth: 4.8,
        grossMarginPct: 36,
        fxCostExposurePct: 32,
        debtServiceRatioPct: 6,
        typicalRunwayTargetMonths: 15,
        profileNote: "Upfront stock lockup · Tight margin",
        summary:
          "Cash gets trapped in inventory cycles; restocking price jumps can compress runway even while sales grow.",
      },
    ],
    riskDimensions: [
      {
        label: "Cash Burn & Runway Exhaustion",
        score: 46,
        detail:
          "Measures how quickly fixed payroll, rent, and logistics drain reserves during slow sales months.",
      },
      {
        label: "Receivables & Invoice Delay",
        score: 52,
        detail:
          "Late client payments (Net-30 to Net-90) can cause cash crunches even for profitable SMEs.",
      },
      {
        label: "Cost Creep & Energy / Logistics",
        score: 58,
        detail:
          "Fuel, power backup, and transport swings frequently push actual monthly burn 15%–25% above plan.",
      },
      {
        label: "Emergency Reserve Adequacy",
        score: 38,
        detail:
          "Maintaining at least 6 months of net burn buffer significantly lowers forced-closure risk.",
      },
    ],
    quarterlyBenchmarks: [
      { quarter: "Q1", operatingMarginPct: -18 },
      { quarter: "Q2", operatingMarginPct: -9 },
      { quarter: "Q3", operatingMarginPct: -2 },
      { quarter: "Q4", operatingMarginPct: 7 },
      { quarter: "Q5", operatingMarginPct: 13 },
      { quarter: "Q6", operatingMarginPct: 18 },
    ],
    actionGuidance: [
      "Keep at least 6 months of net burn on hand before taking on fixed long-term leases or full-time payroll.",
      "Turn on Stress shock to check whether a 20% revenue dip still leaves cash above zero.",
      "Use the funding checklist and programme list on the Finance & Funding page before you apply externally.",
    ],
  },
  "capital-mix": {
    slug: "capital-mix",
    name: "Grants & Credit",
    shortName: "Capital Mix",
    tagline: "Non-dilutive grants versus microfinance and commercial credit",
    description:
      "Compare how grants, commercial SME loans, and diaspora trade financing affect debt-service pressure and cash retention.",
    riskLevel: "Moderate",
    riskScore: 4.9,
    revenueVolatility: 15.0,
    expectedMonthlyGrowth: 5.0,
    grossMarginPct: 56,
    typicalBreakEvenLabel: "6–14 months",
    financingFocus: "Grants, DFI programmes, supplier credit and working capital",
    accentHex: "#0284c7",
    subProfiles: [
      {
        id: "grant-non-dilutive",
        name: "Non-Dilutive Grants & Programmes",
        code: "GRANT-0%",
        riskLevel: "Low",
        riskScore: 2.2,
        revenueVolatility: 10.0,
        expectedMonthlyGrowth: 5.2,
        grossMarginPct: 60,
        fxCostExposurePct: 12,
        debtServiceRatioPct: 0,
        typicalRunwayTargetMonths: 12,
        profileNote: "0% interest · Milestone reporting",
        summary:
          "Development grants, foundation awards, and ecosystem programmes that strengthen cash without monthly debt repayments.",
      },
      {
        id: "diaspora-trade-blend",
        name: "Diaspora Partner + Supplier Credit",
        code: "DIAS-BLEND",
        riskLevel: "Moderate",
        riskScore: 4.8,
        revenueVolatility: 16.5,
        expectedMonthlyGrowth: 5.8,
        grossMarginPct: 54,
        fxCostExposurePct: 24,
        debtServiceRatioPct: 8,
        typicalRunwayTargetMonths: 12,
        profileNote: "Flexible terms · Currency check",
        summary:
          "Blends diaspora angel capital or supplier credit with operating cash flow; watch cross-border repayment currency mismatches.",
      },
      {
        id: "commercial-mfi-debt",
        name: "Commercial SME Loan / Microfinance",
        code: "SME-DEBT",
        riskLevel: "High",
        riskScore: 7.4,
        revenueVolatility: 20.0,
        expectedMonthlyGrowth: 4.5,
        grossMarginPct: 48,
        fxCostExposurePct: 20,
        debtServiceRatioPct: 19,
        typicalRunwayTargetMonths: 18,
        profileNote: "18%–28% APR · Fixed monthly due",
        summary:
          "High fixed monthly principal and interest obligations can rapidly drain cash if revenue slows for even two consecutive months.",
      },
    ],
    riskDimensions: [
      {
        label: "Debt-Service Coverage Pressure",
        score: 64,
        detail:
          "Fixed monthly loan installments remain due even during seasonal revenue dips.",
      },
      {
        label: "Cost of Capital / Interest Burden",
        score: 72,
        detail:
          "Local commercial SME borrowing rates (18%–30%+) can consume operating profit if margins are thin.",
      },
      {
        label: "Documentation & Eligibility Gap",
        score: 48,
        detail:
          "Incomplete registration, tax clearance, or financial statements block lower-cost DFI grants.",
      },
      {
        label: "Collateral & Personal Guarantee Risk",
        score: 56,
        detail:
          "High-collateral credit exposes founder assets during macro downturns.",
      },
    ],
    quarterlyBenchmarks: [
      { quarter: "Q1", operatingMarginPct: 4 },
      { quarter: "Q2", operatingMarginPct: 7 },
      { quarter: "Q3", operatingMarginPct: 5 },
      { quarter: "Q4", operatingMarginPct: 11 },
      { quarter: "Q5", operatingMarginPct: 14 },
      { quarter: "Q6", operatingMarginPct: 16 },
    ],
    actionGuidance: [
      "Prioritize non-dilutive grants and customer prepayments before high-APR short-term working capital loans.",
      "Keep total debt repayments under 10%–12% of monthly gross revenue so seasonal dips never trigger default.",
      "Finish the existing funding-readiness checklist before you follow an external apply link.",
    ],
  },
  performance: {
    slug: "performance",
    name: "Revenue & Margins",
    shortName: "Performance",
    tagline: "Unit economics, gross margin resilience and SME growth",
    description:
      "Assess ongoing financial performance across digital platforms, agri-processing, and cross-border commerce to spot margin leaks early.",
    riskLevel: "Elevated",
    riskScore: 5.8,
    revenueVolatility: 22.0,
    expectedMonthlyGrowth: 6.5,
    grossMarginPct: 58,
    typicalBreakEvenLabel: "10–20 months",
    financingFocus: "Growth equity, revenue-based scaling and expansion capital",
    accentHex: "#c9920a",
    subProfiles: [
      {
        id: "digital-saas",
        name: "Digital / SaaS / Fintech SME",
        code: "DIGITAL",
        riskLevel: "Moderate",
        riskScore: 5.4,
        revenueVolatility: 20.0,
        expectedMonthlyGrowth: 7.5,
        grossMarginPct: 76,
        fxCostExposurePct: 28,
        debtServiceRatioPct: 0,
        typicalRunwayTargetMonths: 18,
        profileNote: "~76% gross margin · Cloud USD costs",
        summary:
          "Strong unit economics once customer acquisition stabilizes, though cloud/API bills are often priced in USD.",
      },
      {
        id: "agro-processing",
        name: "Agri-Processing & Light Manufacturing",
        code: "AGRO-MFG",
        riskLevel: "Elevated",
        riskScore: 6.1,
        revenueVolatility: 24.5,
        expectedMonthlyGrowth: 5.2,
        grossMarginPct: 41,
        fxCostExposurePct: 25,
        debtServiceRatioPct: 5,
        typicalRunwayTargetMonths: 15,
        profileNote: "Seasonal harvest · Equipment capex",
        summary:
          "Steady local and export demand balanced against harvest seasonality, cold-chain reliability, and machinery maintenance.",
      },
      {
        id: "cross-border-commerce",
        name: "Cross-Border Commerce & Marketplace",
        code: "COMMERCE",
        riskLevel: "High",
        riskScore: 6.8,
        revenueVolatility: 28.0,
        expectedMonthlyGrowth: 6.8,
        grossMarginPct: 33,
        fxCostExposurePct: 40,
        debtServiceRatioPct: 4,
        typicalRunwayTargetMonths: 14,
        profileNote: "High turnover · Fulfillment sensitivity",
        summary:
          "Rapid top-line scaling potential, but thin net margins require strict control over fulfillment and customer acquisition cost.",
      },
    ],
    riskDimensions: [
      {
        label: "Gross Margin Compression",
        score: 58,
        detail:
          "Rising input, packaging, or delivery fees quickly erode thin product margins if prices stay static.",
      },
      {
        label: "Seasonal Demand Volatility",
        score: 64,
        detail:
          "Quarterly sales swings of ±25% require flexible staffing and conservative inventory bets.",
      },
      {
        label: "Customer Concentration Risk",
        score: 54,
        detail:
          "Relying on 1–2 anchor clients for >40% of revenue creates sudden cliff risk.",
      },
      {
        label: "CAC Payback & Scaling Drag",
        score: 48,
        detail:
          "Rapid growth increases working-capital needs before new customers pay back acquisition spend.",
      },
    ],
    quarterlyBenchmarks: [
      { quarter: "Q1", operatingMarginPct: 6 },
      { quarter: "Q2", operatingMarginPct: 11 },
      { quarter: "Q3", operatingMarginPct: -3 },
      { quarter: "Q4", operatingMarginPct: 19 },
      { quarter: "Q5", operatingMarginPct: 15 },
      { quarter: "Q6", operatingMarginPct: 22 },
    ],
    actionGuidance: [
      "Track gross margin on top-selling lines; volume growth without positive contribution margin accelerates cash burn.",
      "Review quarterly margin swings and build cash reserves during peak seasons ahead of slower quarters.",
      "Keep 6 or more months of sales records ready — that item is already on the funding-readiness checklist.",
    ],
  },
  "fx-cross-border": {
    slug: "fx-cross-border",
    name: "FX & Cross-Border",
    shortName: "FX & Diaspora",
    tagline: "Currency depreciation, inflation and diaspora corridor risk",
    description:
      "Stress-test currency mismatches, local inflation erosion, and cross-border settlement costs for exporters and diaspora-owned businesses.",
    riskLevel: "High",
    riskScore: 7.6,
    revenueVolatility: 34.0,
    expectedMonthlyGrowth: 6.0,
    grossMarginPct: 52,
    typicalBreakEvenLabel: "12–24 months",
    financingFocus: "Export hedging, multi-currency treasury and diaspora corridors",
    accentHex: "#be123c",
    subProfiles: [
      {
        id: "usd-exporter",
        name: "Export / Diaspora Earner (Local OpEx)",
        code: "FX-HEDGE",
        riskLevel: "Moderate",
        riskScore: 4.9,
        revenueVolatility: 21.0,
        expectedMonthlyGrowth: 6.4,
        grossMarginPct: 64,
        fxCostExposurePct: 10,
        debtServiceRatioPct: 0,
        typicalRunwayTargetMonths: 12,
        profileNote: "Hard-currency inflows · Natural hedge",
        summary:
          "Earns USD/GBP/EUR from diaspora or export clients while paying local operational costs—resilient to local currency weakness.",
      },
      {
        id: "multi-corridor",
        name: "Multi-Corridor Diaspora Trade",
        code: "CORRIDOR",
        riskLevel: "Elevated",
        riskScore: 6.8,
        revenueVolatility: 30.0,
        expectedMonthlyGrowth: 6.0,
        grossMarginPct: 50,
        fxCostExposurePct: 45,
        debtServiceRatioPct: 4,
        typicalRunwayTargetMonths: 15,
        profileNote: "Dual-currency treasury · Transfer fees",
        summary:
          "Operates across UK/US/EU and African corridors; exposed to settlement delays, FX spreads (2%–5%), and customs timing.",
      },
      {
        id: "local-rev-usd-cost",
        name: "Local Revenue + USD Imported Inputs",
        code: "FX-MISMATCH",
        riskLevel: "High",
        riskScore: 8.6,
        revenueVolatility: 42.0,
        expectedMonthlyGrowth: 5.5,
        grossMarginPct: 42,
        fxCostExposurePct: 72,
        debtServiceRatioPct: 6,
        typicalRunwayTargetMonths: 18,
        profileNote: "72% FX cost exposure · High squeeze",
        summary:
          "Collects revenue in local currency while paying USD for software, raw materials, or imported stock—vulnerable to sudden devaluation.",
      },
    ],
    riskDimensions: [
      {
        label: "FX Mismatch & Devaluation Shock",
        score: 84,
        detail:
          "A 20% currency depreciation immediately inflates imported inventory and USD SaaS bills.",
      },
      {
        label: "Local Inflation Erosion",
        score: 76,
        detail:
          "Elevated CPI erodes idle local-currency cash balances unless swept into productive stock or FX reserves.",
      },
      {
        label: "Cross-Border Settlement & Fee Drag",
        score: 62,
        detail:
          "Correspondent banking spreads and transfer delays can lock up 3%–6% of working capital.",
      },
      {
        label: "Export / Diaspora Revenue Buffer",
        score: 44,
        detail:
          "Shifting even 25% of sales to diaspora or export buyers dramatically lowers FX vulnerability.",
      },
    ],
    quarterlyBenchmarks: [
      { quarter: "Q1", operatingMarginPct: 12 },
      { quarter: "Q2", operatingMarginPct: -14 },
      { quarter: "Q3", operatingMarginPct: 9 },
      { quarter: "Q4", operatingMarginPct: 24 },
      { quarter: "Q5", operatingMarginPct: -6 },
      { quarter: "Q6", operatingMarginPct: 17 },
    ],
    actionGuidance: [
      "Match revenue and debt currencies wherever possible—avoid hard-currency loans when earning solely in local currency.",
      "Build a 15%–20% FX buffer into pricing if over 35% of cost of goods relies on imported inputs or USD tools.",
      "Expand diaspora or regional export sales to create a natural hard-currency hedge.",
    ],
  },
};

export const PILLAR_LIST: BusinessPillar[] = [
  BUSINESS_PILLARS.runway,
  BUSINESS_PILLARS["capital-mix"],
  BUSINESS_PILLARS.performance,
  BUSINESS_PILLARS["fx-cross-border"],
];

export interface BusinessProjectionPoint {
  month: number;
  label: string;
  downsideCash: number;
  baseCash: number;
  upsideCash: number;
  monthlyRevenue: number;
  monthlyNetCashFlow: number;
}

export interface BusinessProjectionSummary {
  series: BusinessProjectionPoint[];
  finalBaseCash: number;
  finalDownsideCash: number;
  finalUpsideCash: number;
  finalMonthlyRevenue: number;
  finalOperatingMarginPct: number;
  runwayMonthsBase: number | null;
  runwayMonthsDownside: number | null;
  breakEvenMonth: number | null;
}

export function simulateBusinessCashFlow({
  startingCash,
  monthlyRevenue,
  monthlyCosts,
  months,
  subProfile,
  stressShock,
}: {
  startingCash: number;
  monthlyRevenue: number;
  monthlyCosts: number;
  months: number;
  subProfile: BusinessSubProfile;
  stressShock: boolean;
}): BusinessProjectionSummary {
  const safeMonths = Math.max(3, Math.min(60, Math.round(months)));
  const volRatio = subProfile.revenueVolatility / 100;
  const baseMonthlyGrowth = subProfile.expectedMonthlyGrowth / 100;
  const fxShockCostMultiplier = stressShock
    ? 1 + (subProfile.fxCostExposurePct / 100) * 0.25
    : 1;
  const stressRevMultiplier = stressShock ? 0.8 : 1;
  const debtServiceRate = subProfile.debtServiceRatioPct / 100;

  let baseCash = startingCash;
  let downsideCash = startingCash;
  let upsideCash = startingCash;
  let rev = monthlyRevenue * stressRevMultiplier;
  let costs = monthlyCosts * fxShockCostMultiplier;

  let runwayMonthsBase: number | null = null;
  let runwayMonthsDownside: number | null = null;
  let breakEvenMonth: number | null = null;

  const series: BusinessProjectionPoint[] = [
    {
      month: 0,
      label: "M0",
      downsideCash: Math.round(startingCash),
      baseCash: Math.round(startingCash),
      upsideCash: Math.round(startingCash),
      monthlyRevenue: Math.round(rev),
      monthlyNetCashFlow: Math.round(rev - costs - rev * debtServiceRate),
    },
  ];

  let lastNetFlow = 0;

  for (let m = 1; m <= safeMonths; m++) {
    const taperedGrowth =
      baseMonthlyGrowth * Math.pow(0.96, Math.max(0, m - 12));
    rev = rev * (1 + taperedGrowth);
    costs = costs * (1 + Math.min(0.014, taperedGrowth * 0.42));

    const debtPayment = rev * debtServiceRate;
    const baseNet = rev - costs - debtPayment;

    const downsideRev = rev * Math.max(0.45, 1 - volRatio * 0.75);
    const upsideRev = rev * (1 + volRatio * 0.65);
    const downsideNet =
      downsideRev -
      costs * (1 + (subProfile.fxCostExposurePct / 100) * 0.12) -
      debtPayment;
    const upsideNet = upsideRev - costs - debtPayment;

    baseCash += baseNet;
    downsideCash += downsideNet;
    upsideCash += upsideNet;
    lastNetFlow = baseNet;

    if (runwayMonthsBase === null && baseCash <= 0) {
      runwayMonthsBase = m;
    }
    if (runwayMonthsDownside === null && downsideCash <= 0) {
      runwayMonthsDownside = m;
    }
    if (breakEvenMonth === null && baseNet >= 0) {
      breakEvenMonth = m;
    }

    series.push({
      month: m,
      label: `M${m}`,
      downsideCash: Math.round(downsideCash),
      baseCash: Math.round(baseCash),
      upsideCash: Math.round(upsideCash),
      monthlyRevenue: Math.round(rev),
      monthlyNetCashFlow: Math.round(baseNet),
    });
  }

  const finalOperatingMarginPct = rev > 0 ? (lastNetFlow / rev) * 100 : -100;

  return {
    series,
    finalBaseCash: Math.round(baseCash),
    finalDownsideCash: Math.round(downsideCash),
    finalUpsideCash: Math.round(upsideCash),
    finalMonthlyRevenue: Math.round(rev),
    finalOperatingMarginPct,
    runwayMonthsBase,
    runwayMonthsDownside,
    breakEvenMonth,
  };
}

export function formatCashAmount(
  value: number,
  currency: { code: string; symbol: string; locale: string },
  compact = false,
): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (compact || abs >= 1_000_000) {
    if (abs >= 1_000_000_000) {
      return `${sign}${currency.symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${currency.symbol}${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (compact && abs >= 1_000) {
      return `${sign}${currency.symbol}${(abs / 1_000).toFixed(0)}k`;
    }
  }

  return `${sign}${new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    maximumFractionDigits: 0,
  }).format(Math.round(abs))}`;
}

export function formatPct(value: number, showSign = false): string {
  const prefix = showSign && value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(1)}%`;
}

export function defaultCashInputs(
  exampleAmount: number,
  annualRevenue: number,
): { startingCash: number; monthlyRevenue: number; monthlyCosts: number } {
  const monthlyRevenue =
    annualRevenue > 0
      ? Math.max(0, Math.round(annualRevenue / 12))
      : Math.max(0, Math.round(exampleAmount / 8));
  const monthlyCosts = Math.max(0, Math.round(monthlyRevenue * 1.25) || Math.round(exampleAmount / 6));
  const startingCash = Math.max(0, Math.round(exampleAmount));

  return { startingCash, monthlyRevenue, monthlyCosts };
}
