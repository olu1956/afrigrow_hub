"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Coins,
  Globe2,
  Landmark,
  ShieldCheck,
  Target,
} from "lucide-react";
import { DashboardPageLayout } from "@/components/dashboard/DashboardPageLayout";
import {
  dashboardCardClass,
  marketingFieldBorderClass,
} from "@/components/dashboard/DashboardPageCanvas";
import {
  CashTrajectoryChart,
  MarginBarChart,
} from "@/components/funding/CashTrajectoryChart";
import { useSession } from "@/components/providers/SessionProvider";
import { getFundingProfileAction } from "@/lib/auth/funding-actions";
import { calculateReadiness, defaultCompletedItems } from "@/lib/funding-data";
import {
  BUSINESS_PILLARS,
  CALCULATOR_CURRENCIES,
  CALCULATOR_CURRENCY_ORDER,
  PILLAR_LIST,
  defaultCalculatorCurrencyCode,
  defaultCashInputs,
  formatCashAmount,
  formatPct,
  rescaleCashAmount,
  simulateBusinessCashFlow,
  type BusinessPillarSlug,
  type CalculatorCurrencyCode,
} from "@/lib/funding/business-risk";
import {
  fundingCurrencyHint,
  resolveBusinessCurrency,
} from "@/lib/funding/currency";
import { useDashboardBusiness } from "@/lib/use-dashboard-business";

const inputClass = `w-full rounded-xl ${marketingFieldBorderClass} bg-white px-4 py-2.5 text-sm font-medium text-foreground outline-none transition placeholder:text-foreground/45 hover:border-primary focus:border-primary focus:ring-2 focus:ring-primary/20`;

const HORIZON_PRESETS = [6, 12, 24, 36, 60];

const PILLAR_ICONS: Record<
  BusinessPillarSlug,
  typeof ShieldCheck
> = {
  runway: ShieldCheck,
  "capital-mix": Landmark,
  performance: BarChart3,
  "fx-cross-border": Globe2,
};

type ViewId = "overview" | BusinessPillarSlug;

function parseAmount(raw: string): number {
  const parsed = Number.parseFloat(raw.replace(/,/g, ""));
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

function runwayLabel(month: number | null, horizon: number): string {
  if (month === null) return `Cash lasts through M${horizon}`;
  return `Runs out in month ${month}`;
}

export function CashRiskCalculator() {
  const { hydrated, authEnabled } = useSession();
  const { business } = useDashboardBusiness();
  const country = business.country.trim();
  const businessCurrency = useMemo(() => resolveBusinessCurrency(country), [country]);
  const defaults = useMemo(
    () => defaultCashInputs(businessCurrency.exampleAmount, 0),
    [businessCurrency.exampleAmount],
  );

  const initialized = useRef(false);
  const currencyTouched = useRef(false);
  const [view, setView] = useState<ViewId>("overview");
  const [months, setMonths] = useState(24);
  const [currencyCode, setCurrencyCode] = useState<CalculatorCurrencyCode>(
    defaultCalculatorCurrencyCode(businessCurrency.code),
  );
  const currency = CALCULATOR_CURRENCIES[currencyCode];
  const [startingCash, setStartingCash] = useState(String(defaults.startingCash));
  const [monthlyRevenue, setMonthlyRevenue] = useState(String(defaults.monthlyRevenue));
  const [monthlyCosts, setMonthlyCosts] = useState(String(defaults.monthlyCosts));
  const [stressShock, setStressShock] = useState(false);
  const [selectedProfiles, setSelectedProfiles] = useState<Record<BusinessPillarSlug, string>>({
    runway: BUSINESS_PILLARS.runway.subProfiles[0].id,
    "capital-mix": BUSINESS_PILLARS["capital-mix"].subProfiles[0].id,
    performance: BUSINESS_PILLARS.performance.subProfiles[0].id,
    "fx-cross-border": BUSINESS_PILLARS["fx-cross-border"].subProfiles[0].id,
  });
  const [completed, setCompleted] = useState<Set<string>>(defaultCompletedItems);
  const [annualRevenue, setAnnualRevenue] = useState(0);
  const [loadingProfile, setLoadingProfile] = useState(authEnabled);
  const [prefillNote, setPrefillNote] = useState<string | null>(null);

  const readiness = useMemo(() => calculateReadiness(completed), [completed]);

  useEffect(() => {
    if (!hydrated || currencyTouched.current) return;
    setCurrencyCode(defaultCalculatorCurrencyCode(businessCurrency.code));
  }, [businessCurrency.code, hydrated]);

  useEffect(() => {
    const next = defaultCashInputs(businessCurrency.exampleAmount, annualRevenue);
    if (!initialized.current) {
      setStartingCash(String(next.startingCash));
      setMonthlyRevenue(String(next.monthlyRevenue));
      setMonthlyCosts(String(next.monthlyCosts));
    }
  }, [annualRevenue, businessCurrency.exampleAmount]);

  useEffect(() => {
    if (!hydrated || initialized.current) return;

    async function loadProfile() {
      setLoadingProfile(true);
      if (!authEnabled) {
        initialized.current = true;
        setLoadingProfile(false);
        return;
      }

      const result = await getFundingProfileAction();
      if (result.ok && result.profile) {
        const savedAnnual = result.profile.annual_revenue;
        setAnnualRevenue(savedAnnual);
        setCompleted(new Set(result.profile.recommendations.completedChecklist));
        const next = defaultCashInputs(businessCurrency.exampleAmount, savedAnnual);
        setStartingCash(String(next.startingCash));
        setMonthlyRevenue(String(next.monthlyRevenue));
        setMonthlyCosts(String(next.monthlyCosts));
        if (savedAnnual > 0) {
          setPrefillNote(
            `Monthly revenue starts from the annual revenue saved on your funding profile (${businessCurrency.code}).`,
          );
        }
      }
      initialized.current = true;
      setLoadingProfile(false);
    }

    void loadProfile();
  }, [authEnabled, businessCurrency.code, businessCurrency.exampleAmount, hydrated]);

  function switchCurrency(nextCode: CalculatorCurrencyCode) {
    if (nextCode === currencyCode) return;
    setStartingCash(String(rescaleCashAmount(parseAmount(startingCash), currencyCode, nextCode)));
    setMonthlyRevenue(String(rescaleCashAmount(parseAmount(monthlyRevenue), currencyCode, nextCode)));
    setMonthlyCosts(String(rescaleCashAmount(parseAmount(monthlyCosts), currencyCode, nextCode)));
    currencyTouched.current = true;
    setCurrencyCode(nextCode);
  }

  const cash = parseAmount(startingCash);
  const revenue = parseAmount(monthlyRevenue);
  const costs = parseAmount(monthlyCosts);

  const overviewSims = useMemo(() => {
    return PILLAR_LIST.map((pillar) => {
      const profile =
        pillar.subProfiles.find((item) => item.id === selectedProfiles[pillar.slug]) ??
        pillar.subProfiles[0];
      return {
        pillar,
        profile,
        sim: simulateBusinessCashFlow({
          startingCash: cash,
          monthlyRevenue: revenue,
          monthlyCosts: costs,
          months,
          subProfile: profile,
          stressShock,
        }),
      };
    });
  }, [cash, costs, months, revenue, selectedProfiles, stressShock]);

  const activePillar = view === "overview" ? null : BUSINESS_PILLARS[view];
  const activeProfile = activePillar
    ? (activePillar.subProfiles.find((item) => item.id === selectedProfiles[activePillar.slug]) ??
      activePillar.subProfiles[0])
    : null;
  const activeSim =
    activePillar && activeProfile
      ? simulateBusinessCashFlow({
          startingCash: cash,
          monthlyRevenue: revenue,
          monthlyCosts: costs,
          months,
          subProfile: activeProfile,
          stressShock,
        })
      : null;

  const overviewChartPoints = overviewSims[0]
    ? overviewSims[0].sim.series.map((point, index) => ({
        label: point.label,
        values: {
          runway: overviewSims[0].sim.series[index].baseCash,
          "capital-mix": overviewSims[1].sim.series[index].baseCash,
          performance: overviewSims[2].sim.series[index].baseCash,
          "fx-cross-border": overviewSims[3].sim.series[index].baseCash,
        },
      }))
    : [];

  return (
    <DashboardPageLayout
      title="Cash & risk calculator"
      description="Stress-test runway, grants versus credit, margins, and FX with your cash figures. Funding readiness stays on the checklist."
      action={
        <Link
          href="/dashboard/funding"
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-primary-light/50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to funding
        </Link>
      }
      heroExtra={
        loadingProfile ? (
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted">
            Loading your funding profile…
          </div>
        ) : undefined
      }
    >
      <section className={`${dashboardCardClass} space-y-3`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Signed-in business
            </p>
            <h2 className="mt-1 font-semibold text-foreground">
              {business.name || "Your business"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {country
                ? `${country} · amounts in ${currency.code}`
                : "Set your country in Profile or Settings to use local currency."}
            </p>
            <p className="mt-1 text-xs text-muted">{fundingCurrencyHint(country)}</p>
            <p className="mt-1 text-xs text-muted">
              Currency switching uses fixed approximate rates, not live FX.
            </p>
            {prefillNote ? <p className="mt-2 text-xs text-muted">{prefillNote}</p> : null}
          </div>
          <div className="rounded-xl border border-primary/20 bg-primary-light/40 px-4 py-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
              <Target className="h-3.5 w-3.5" />
              Funding readiness
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">{readiness}%</p>
            <p className="mt-1 text-xs text-muted">
              This is the saved checklist score. The calculator does not replace it.
            </p>
            <Link
              href="/dashboard/funding#funding-readiness"
              className="mt-2 inline-block text-xs font-semibold text-primary hover:underline"
            >
              Open the readiness checklist
            </Link>
          </div>
        </div>
      </section>

      <section className={`${dashboardCardClass} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-foreground">Cash inputs</h2>
            <p className="mt-1 text-sm text-muted">
              Enter starting cash, monthly revenue, and monthly costs. Risk scores on each view come
              from the operating model you pick, not from a second readiness percentage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted">
              <Coins className="h-3.5 w-3.5" />
              Currency
            </span>
            {CALCULATOR_CURRENCY_ORDER.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => switchCurrency(code)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                  currencyCode === code
                    ? "bg-primary text-white"
                    : "bg-primary-light text-primary hover:bg-primary-light/70"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStressShock((value) => !value)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
              stressShock
                ? "border-red-300 bg-red-50 text-red-700"
                : "border-border bg-background text-muted hover:text-foreground"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            {stressShock ? "Stress shock on (−20% sales, extra FX cost)" : "Simulate stress shock"}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 text-sm font-medium text-foreground">
            Starting cash ({currency.symbol})
            <input
              type="number"
              min="0"
              value={startingCash}
              onChange={(event) => setStartingCash(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-foreground">
            Monthly revenue ({currency.symbol})
            <input
              type="number"
              min="0"
              value={monthlyRevenue}
              onChange={(event) => setMonthlyRevenue(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium text-foreground">
            Monthly costs ({currency.symbol})
            <input
              type="number"
              min="0"
              value={monthlyCosts}
              onChange={(event) => setMonthlyCosts(event.target.value)}
              className={inputClass}
            />
          </label>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-foreground">Forecast horizon</span>
            <span className="font-semibold text-foreground">{months} months</span>
          </div>
          <input
            type="range"
            min={3}
            max={60}
            value={months}
            onChange={(event) => setMonths(Number(event.target.value))}
            className="w-full accent-primary"
            aria-label="Forecast horizon in months"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {HORIZON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setMonths(preset)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  months === preset
                    ? "bg-primary text-white"
                    : "bg-primary-light text-primary hover:bg-primary-light/70"
                }`}
              >
                {preset}M
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setView("overview")}
          className={`rounded-xl px-3 py-2 text-sm font-medium ${
            view === "overview" ? "bg-primary text-white" : "bg-card text-muted hover:text-foreground"
          }`}
        >
          All four views
        </button>
        {PILLAR_LIST.map((pillar) => (
          <button
            key={pillar.slug}
            type="button"
            onClick={() => setView(pillar.slug)}
            className={`rounded-xl px-3 py-2 text-sm font-medium ${
              view === pillar.slug ? "bg-primary text-white" : "bg-card text-muted hover:text-foreground"
            }`}
          >
            {pillar.shortName}
          </button>
        ))}
      </div>

      {view === "overview" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {overviewSims.map(({ pillar, profile, sim }) => {
              const Icon = PILLAR_ICONS[pillar.slug];
              return (
                <button
                  key={pillar.slug}
                  type="button"
                  onClick={() => setView(pillar.slug)}
                  className={`${dashboardCardClass} text-left`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light"
                      style={{ color: pillar.accentHex }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold text-foreground">{pillar.name}</h3>
                      <p className="text-xs text-muted">{profile.name}</p>
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted">Risk</dt>
                      <dd className="font-semibold text-foreground">
                        {profile.riskLevel} · {profile.riskScore.toFixed(1)}/10
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Break-even</dt>
                      <dd className="font-semibold text-foreground">
                        {sim.breakEvenMonth === null ? `After M${months}` : `Month ${sim.breakEvenMonth}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Runway</dt>
                      <dd className="font-semibold text-foreground">
                        {runwayLabel(sim.runwayMonthsBase, months)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Cash at M{months}</dt>
                      <dd className="font-semibold text-foreground">
                        {formatCashAmount(sim.finalBaseCash, currency)}
                      </dd>
                    </div>
                  </dl>
                </button>
              );
            })}
          </div>

          <section className={dashboardCardClass}>
            <h2 className="font-semibold text-foreground">
              {months}-month cash across the four views
            </h2>
            <p className="mt-1 text-sm text-muted">
              Each line uses the operating model selected for that view and the cash inputs above.
            </p>
            <div className="mt-4">
              <CashTrajectoryChart
                title="Cash trajectory across the four risk views"
                points={overviewChartPoints}
                currency={currency}
                lines={PILLAR_LIST.map((pillar) => ({
                  key: pillar.slug,
                  label: pillar.shortName,
                  color: pillar.accentHex,
                }))}
              />
            </div>
          </section>
        </>
      ) : null}

      {activePillar && activeProfile && activeSim ? (
        <>
          <section className={dashboardCardClass}>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {activePillar.name}
            </p>
            <h2 className="mt-1 font-semibold text-foreground">{activePillar.tagline}</h2>
            <p className="mt-2 text-sm text-muted">{activePillar.description}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {activePillar.subProfiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() =>
                    setSelectedProfiles((current) => ({
                      ...current,
                      [activePillar.slug]: profile.id,
                    }))
                  }
                  className={`rounded-xl px-3 py-2 text-left text-sm ${
                    profile.id === activeProfile.id
                      ? "bg-primary text-white"
                      : "bg-primary-light text-foreground hover:bg-primary-light/70"
                  }`}
                >
                  <span className="block font-medium">{profile.name}</span>
                  <span
                    className={`block text-xs ${
                      profile.id === activeProfile.id ? "text-white/80" : "text-muted"
                    }`}
                  >
                    {profile.profileNote}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted">{activeProfile.summary}</p>
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <section className={dashboardCardClass}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">Risk level</p>
              <p className="mt-2 text-xl font-bold text-foreground">{activeProfile.riskLevel}</p>
              <p className="mt-1 text-sm text-muted">{activeProfile.riskScore.toFixed(1)} / 10</p>
              <div className="mt-3 grid grid-cols-10 gap-1">
                {Array.from({ length: 10 }, (_, index) => (
                  <span
                    key={index}
                    className={`h-2 rounded-full ${
                      index < Math.round(activeProfile.riskScore) ? "bg-primary" : "bg-border"
                    }`}
                  />
                ))}
              </div>
            </section>
            <section className={dashboardCardClass}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Revenue volatility
              </p>
              <p className="mt-2 text-xl font-bold text-foreground">
                {activeProfile.revenueVolatility.toFixed(1)}%
              </p>
              <p className="mt-2 text-xs text-muted">
                FX cost exposure {activeProfile.fxCostExposurePct}% · debt service{" "}
                {activeProfile.debtServiceRatioPct}% of sales
              </p>
            </section>
            <section className={dashboardCardClass}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Break-even and margin
              </p>
              <p className="mt-2 text-xl font-bold text-foreground">
                {activeSim.breakEvenMonth === null
                  ? `After M${months}`
                  : `Month ${activeSim.breakEvenMonth}`}
              </p>
              <p className="mt-2 text-xs text-muted">
                Ending margin {formatPct(activeSim.finalOperatingMarginPct, true)} · sector gross
                margin {activeProfile.grossMarginPct}%
              </p>
            </section>
            <section className={dashboardCardClass}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">
                Projected cash
              </p>
              <p className="mt-2 text-xl font-bold text-foreground">
                {formatCashAmount(activeSim.finalBaseCash, currency)}
              </p>
              <p className="mt-2 text-xs text-muted">{runwayLabel(activeSim.runwayMonthsBase, months)}</p>
            </section>
          </div>

          <section className={dashboardCardClass}>
            <h2 className="font-semibold text-foreground">
              {months}-month cash, including downside and upside
            </h2>
            <p className="mt-1 text-sm text-muted">
              Downside and upside follow this model’s revenue volatility. Stress shock cuts sales 20%
              and raises FX-exposed costs.
            </p>
            <div className="mt-4">
              <CashTrajectoryChart
                title={`${activePillar.name} cash trajectory`}
                currency={currency}
                points={activeSim.series.map((point) => ({
                  label: point.label,
                  values: {
                    upsideCash: point.upsideCash,
                    baseCash: point.baseCash,
                    downsideCash: point.downsideCash,
                  },
                }))}
                lines={[
                  { key: "upsideCash", label: "Upside", color: "#0f6b4a", dashed: true },
                  { key: "baseCash", label: "Base", color: activePillar.accentHex },
                  { key: "downsideCash", label: "Downside", color: "#be123c", dashed: true },
                ]}
              />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-xs text-muted">Downside runway</p>
                <p className="mt-1 font-semibold text-foreground">
                  {runwayLabel(activeSim.runwayMonthsDownside, months)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-xs text-muted">Downside to upside cash</p>
                <p className="mt-1 font-semibold text-foreground">
                  {formatCashAmount(activeSim.finalDownsideCash, currency, true)} –{" "}
                  {formatCashAmount(activeSim.finalUpsideCash, currency, true)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-xs text-muted">Financing focus</p>
                <p className="mt-1 font-semibold text-foreground">{activePillar.financingFocus}</p>
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className={dashboardCardClass}>
              <h2 className="font-semibold text-foreground">Risk factors for this view</h2>
              <p className="mt-1 text-sm text-muted">
                These bars describe the view. They are not your funding-readiness checklist.
              </p>
              <div className="mt-4 space-y-4">
                {activePillar.riskDimensions.map((dimension) => (
                  <div key={dimension.label}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">{dimension.label}</span>
                      <span className="text-muted">{dimension.score}/100</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-light">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${dimension.score}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted">{dimension.detail}</p>
                  </div>
                ))}
              </div>
            </section>
            <div className="space-y-6">
              <section className={dashboardCardClass}>
                <h2 className="font-semibold text-foreground">Illustrative quarterly margins</h2>
                <p className="mt-1 text-sm text-muted">
                  Sample seasonality for this view, not your recorded accounts.
                </p>
                <div className="mt-4">
                  <MarginBarChart
                    points={activePillar.quarterlyBenchmarks}
                    color={activePillar.accentHex}
                  />
                </div>
              </section>
              <section className={dashboardCardClass}>
                <h2 className="font-semibold text-foreground">What to do next</h2>
                <ul className="mt-3 space-y-2 text-sm text-muted">
                  {activePillar.actionGuidance.map((note) => (
                    <li key={note}>• {note}</li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          <section className={dashboardCardClass}>
            <h2 className="font-semibold text-foreground">Compare operating models</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 pr-3">Risk</th>
                    <th className="py-2 pr-3">Volatility</th>
                    <th className="py-2 pr-3">FX exposure</th>
                    <th className="py-2">Cash at M{months}</th>
                  </tr>
                </thead>
                <tbody>
                  {activePillar.subProfiles.map((profile) => {
                    const sim = simulateBusinessCashFlow({
                      startingCash: cash,
                      monthlyRevenue: revenue,
                      monthlyCosts: costs,
                      months,
                      subProfile: profile,
                      stressShock,
                    });
                    return (
                      <tr
                        key={profile.id}
                        className="cursor-pointer border-t border-border"
                        onClick={() =>
                          setSelectedProfiles((current) => ({
                            ...current,
                            [activePillar.slug]: profile.id,
                          }))
                        }
                      >
                        <td className="py-2 pr-3 font-medium text-foreground">{profile.name}</td>
                        <td className="py-2 pr-3">{profile.riskLevel}</td>
                        <td className="py-2 pr-3">{profile.revenueVolatility.toFixed(1)}%</td>
                        <td className="py-2 pr-3">{profile.fxCostExposurePct}%</td>
                        <td className="py-2">{formatCashAmount(sim.finalBaseCash, currency)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </DashboardPageLayout>
  );
}
