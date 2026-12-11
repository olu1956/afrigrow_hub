"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";
import { CountrySelect } from "@/components/dashboard/CountrySelect";
import { marketingFieldBorderClass } from "@/components/dashboard/DashboardPageCanvas";
import {
  createStartupProjectAction,
  deleteStartupProjectAction,
  listStartupProjectsAction,
  saveStartupProjectAction,
  type StartupProjectView,
} from "@/lib/auth/startup-project-actions";
import { ContentStrategyPanel } from "@/components/startup/ContentStrategyPanel";
import { MarketSignalPanel } from "@/components/startup/MarketSignalPanel";
import { ConversionPanel } from "@/components/startup/ConversionPanel";
import { LaunchPanel } from "@/components/startup/LaunchPanel";
import { RevenuePackPanel } from "@/components/startup/RevenuePackPanel";
import { OfferPanel } from "@/components/startup/OfferPanel";
import { countryOptionLabel } from "@/lib/countries";
import { STARTUP_CURRENCIES } from "@/lib/startup/currencies";
import { profileCategories } from "@/lib/profile-data";
import {
  BUSINESS_MODELS,
  BUSINESS_STAGES,
  STARTUP_PROJECT_NAME_LIMIT,
  STARTUP_STAGES,
  TEAM_SHAPES,
  emptyStartupContext,
  stageLabel,
  startupProfileProgress,
  statusLabel,
  suggestedCurrencyCode,
  type StartupContext,
  type StartupProjectStatus,
} from "@/lib/startup/context";

const fieldClass = `mt-2 w-full rounded-xl bg-card px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 ${marketingFieldBorderClass}`;

const INTAKE_SCREENS: {
  title: string;
  intro: string;
  fields: (keyof StartupContext)[];
}[] = [
  {
    title: "The idea",
    intro: "Say what you are thinking of starting. Leave a box empty if you do not know yet.",
    fields: ["businessIdea", "productOrService", "businessName"],
  },
  {
    title: "Where it operates",
    intro: "Name the country the business will work in, and where customers are. This can differ from the country you live in.",
    fields: [
      "operatingCountry",
      "residenceCountry",
      "cityRegion",
      "targetMarket",
      "languages",
      "currency",
    ],
  },
  {
    title: "Customers and stage",
    intro: "Describe who you think will buy, and how far along the idea is.",
    fields: ["targetAudience", "industry", "businessModel", "businessStage", "primaryGoal"],
  },
  {
    title: "What you have",
    intro: "Skills, money, and limits change what a later plan should recommend. Skip what you do not know.",
    fields: ["skills", "resources", "budget", "team", "constraints", "preferredChannels"],
  },
];

const FIELD_COPY: Record<
  keyof StartupContext,
  { label: string; hint: string; kind: "long" | "short" }
> = {
  businessIdea: {
    label: "What business are you thinking of starting?",
    hint: "A sentence or two is enough.",
    kind: "long",
  },
  productOrService: {
    label: "What product or service might you offer?",
    hint: "You can change this later.",
    kind: "long",
  },
  businessName: {
    label: "Business name, if you have one",
    hint: "Optional.",
    kind: "short",
  },
  operatingCountry: {
    label: "Which country will the business operate in?",
    hint: "This is the market the later stages should use.",
    kind: "short",
  },
  residenceCountry: {
    label: "Which country do you live in, if it matters?",
    hint: "Leave blank if it is the same, or if you would rather not say.",
    kind: "short",
  },
  cityRegion: {
    label: "City or region",
    hint: "Optional.",
    kind: "short",
  },
  targetMarket: {
    label: "Where are your target customers?",
    hint: "Name a city, a country, or more than one country.",
    kind: "short",
  },
  languages: {
    label: "What language or languages will you use?",
    hint: "For example English, Yoruba, French, or Swahili.",
    kind: "short",
  },
  currency: {
    label: "Which currency should prices use?",
    hint: "Suggested from the operating country. The list includes a currency for every country in the country menu. This is not a live exchange rate.",
    kind: "short",
  },
  targetAudience: {
    label: "Who do you think your customers will be?",
    hint: "A guess is fine. It stays marked as your assumption.",
    kind: "long",
  },
  industry: {
    label: "Industry",
    hint: "Optional.",
    kind: "short",
  },
  businessModel: {
    label: "Business model",
    hint: "Optional.",
    kind: "short",
  },
  businessStage: {
    label: "Are you starting from an idea, testing, registered, or already operating?",
    hint: "Optional.",
    kind: "short",
  },
  primaryGoal: {
    label: "What is your primary goal?",
    hint: "For example a first paying customer, or a new revenue stream.",
    kind: "long",
  },
  skills: {
    label: "What skills or experience do you have?",
    hint: "Optional.",
    kind: "long",
  },
  resources: {
    label: "What resources do you already have?",
    hint: "Tools, premises, a network, stock, or time.",
    kind: "long",
  },
  budget: {
    label: "What is your startup budget?",
    hint: "A range is enough. Write the currency if you name an amount.",
    kind: "short",
  },
  team: {
    label: "Are you starting alone or with a team?",
    hint: "Optional.",
    kind: "short",
  },
  constraints: {
    label: "What limitations or challenges do you anticipate?",
    hint: "Optional.",
    kind: "long",
  },
  preferredChannels: {
    label: "Where do you already reach people?",
    hint: "For example WhatsApp, Instagram, a shop, or a church network.",
    kind: "short",
  },
};

function firstOpenScreen(context: StartupContext): number {
  const index = INTAKE_SCREENS.findIndex((screen) =>
    screen.fields.some((field) => context[field].trim().length === 0),
  );
  return index === -1 ? INTAKE_SCREENS.length - 1 : index;
}

function recordedLines(context: StartupContext): { label: string; value: string }[] {
  return (Object.keys(FIELD_COPY) as (keyof StartupContext)[])
    .filter((key) => context[key].trim().length > 0)
    .map((key) => {
      const raw = context[key].trim();
      const value =
        key === "operatingCountry" || key === "residenceCountry"
          ? countryOptionLabel(raw)
          : key === "industry"
            ? (profileCategories.find((item) => item.value === raw)?.label ?? raw)
            : key === "businessModel"
              ? (BUSINESS_MODELS.find((item) => item.value === raw)?.label ?? raw)
              : key === "businessStage"
                ? (BUSINESS_STAGES.find((item) => item.value === raw)?.label ?? raw)
                : key === "team"
                  ? (TEAM_SHAPES.find((item) => item.value === raw)?.label ?? raw)
                  : raw;
      return { label: FIELD_COPY[key].label, value };
    });
}

export function StartupWorkspace() {
  const [projects, setProjects] = useState<StartupProjectView[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftIdea, setDraftIdea] = useState("");
  const [status, setStatus] = useState<StartupProjectStatus>("draft");
  const [context, setContext] = useState<StartupContext>(emptyStartupContext());
  const [screenIndex, setScreenIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selected = projects.find((project) => project.id === selectedId) ?? null;
  const liveProgress = startupProfileProgress(context);
  const activeProjects = projects.filter((project) => project.status !== "archived");
  const archivedProjects = projects.filter((project) => project.status === "archived");
  const screen = INTAKE_SCREENS[screenIndex];

  useEffect(() => {
    let active = true;
    void listStartupProjectsAction().then((result) => {
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error ?? "Startup projects could not be loaded.");
        return;
      }
      setProjects(result.projects ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  function openProject(project: StartupProjectView, message?: string) {
    setSelectedId(project.id);
    setName(project.name);
    setStatus(project.status);
    setContext(project.context);
    setScreenIndex(firstOpenScreen(project.context));
    setConfirmDelete(false);
    setError(null);
    setNotice(message ?? null);
  }

  function remember(project: StartupProjectView) {
    setProjects((current) => {
      const rest = current.filter((item) => item.id !== project.id);
      return [project, ...rest];
    });
    setName(project.name);
    setStatus(project.status);
    setContext(project.context);
  }

  async function createProject() {
    setSaving(true);
    setError(null);
    setNotice(null);
    const result = await createStartupProjectAction({
      name: draftName,
      businessIdea: draftIdea,
    });
    setSaving(false);
    if (!result.ok || !result.project) {
      setError(result.error ?? "The startup project could not be created.");
      return;
    }
    setDraftName("");
    setDraftIdea("");
    setProjects((current) => [result.project!, ...current]);
    openProject(
      result.project,
      result.prefilledFromProfile
        ? "Country, city, industry, or business name was copied from your saved business profile where those fields already had a value. Change anything that does not belong to this idea."
        : "Project saved on your account. Unanswered questions stay blank.",
    );
  }

  async function save(nextScreen = screenIndex) {
    if (!selected) return false;
    setSaving(true);
    setError(null);
    setNotice(null);
    const result = await saveStartupProjectAction({
      id: selected.id,
      name,
      status,
      context,
    });
    setSaving(false);
    if (!result.ok || !result.project) {
      setError(result.error ?? "The startup project could not be saved.");
      return false;
    }
    remember(result.project);
    setScreenIndex(nextScreen);
    setNotice("Saved on your account.");
    return true;
  }

  async function removeProject() {
    if (!selected) return;
    setSaving(true);
    setError(null);
    const result = await deleteStartupProjectAction(selected.id);
    setSaving(false);
    if (!result.ok) {
      setError(result.error ?? "The startup project could not be deleted.");
      return;
    }
    setProjects((current) => current.filter((project) => project.id !== selected.id));
    setSelectedId(null);
    setConfirmDelete(false);
    setNotice("Project deleted from your account.");
  }

  function updateField<K extends keyof StartupContext>(key: K, value: StartupContext[K]) {
    setContext((current) => ({ ...current, [key]: value }));
  }

  function updateOperatingCountry(value: string) {
    setContext((current) => {
      const previous = suggestedCurrencyCode(current.operatingCountry);
      const nextCurrency = suggestedCurrencyCode(value);
      const currency =
        !current.currency || current.currency === previous ? nextCurrency : current.currency;
      return { ...current, operatingCountry: value, currency };
    });
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted" aria-busy="true">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        Loading your startup projects…
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="grid gap-6 lg:grid-cols-5">
        <form
          className="rounded-2xl border border-border bg-card p-5 lg:col-span-3"
          onSubmit={(event) => {
            event.preventDefault();
            void createProject();
          }}
        >
          <h2 className="text-lg font-semibold text-foreground">New startup project</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            A project is a saved idea on your account. It does not register a company, and it does not publish a directory listing.
          </p>
          <label className="mt-4 block text-sm font-semibold text-foreground" htmlFor="new-startup-name">
            Project name
          </label>
          <input
            id="new-startup-name"
            value={draftName}
            maxLength={STARTUP_PROJECT_NAME_LIMIT}
            onChange={(event) => setDraftName(event.target.value)}
            className={fieldClass}
            placeholder="For example, Home catering in Leeds"
          />
          <label className="mt-4 block text-sm font-semibold text-foreground" htmlFor="new-startup-idea">
            Business idea <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="new-startup-idea"
            value={draftIdea}
            maxLength={2000}
            rows={4}
            onChange={(event) => setDraftIdea(event.target.value)}
            className={fieldClass}
            placeholder="What are you thinking of starting?"
          />
          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="mt-3 text-sm text-primary">
              {notice}
            </p>
          ) : null}
          <button
            type="submit"
            className="mt-4 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={saving}
          >
            {saving ? "Saving…" : "Create project"}
          </button>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            You can keep up to 12 projects, including archived ones.
          </p>
        </form>
        <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <h2 className="font-semibold text-foreground">Your projects</h2>
          {projects.length === 0 ? (
            <p className="mt-2 text-sm leading-relaxed text-muted">
              No startup project yet. Create one to save the idea and come back to it.
            </p>
          ) : (
            <ProjectList
              active={activeProjects}
              archived={archivedProjects}
              onOpen={(project) => openProject(project)}
            />
          )}
        </section>
      </div>
    );
  }

  const lines = recordedLines(context);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
          onClick={() => {
            setSelectedId(null);
            setNotice(null);
            setError(null);
          }}
        >
          <ArrowLeft className="h-4 w-4" />
          All projects
        </button>
        <p className="text-sm text-muted">
          {liveProgress.filled} of {liveProgress.total} details on this form · {statusLabel(status)}
        </p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STARTUP_STAGES.map((stage, index) => {
          const current = stage.key === selected.currentStage;
          return (
            <li key={stage.key}>
              <button
                type="button"
                className={`h-full w-full rounded-2xl border p-4 text-left ${
                  current ? "border-primary bg-primary-light" : "border-border bg-card"
                }`}
                onClick={() =>
                  document.getElementById(`startup-${stage.key}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Step {index + 1}
                  {stage.available ? "" : " · Not available yet"}
                </p>
                <p className="mt-1 font-semibold text-foreground">{stage.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{stage.summary}</p>
                <p className="mt-3 text-sm font-semibold text-primary">Open this step</p>
              </button>
            </li>
          );
        })}
      </ol>

      <div id="startup-research" className="scroll-mt-24">
        <MarketSignalPanel
          key={selected.id}
          projectId={selected.id}
          hasIdea={context.businessIdea.trim().length > 0}
        />
      </div>
      <div id="startup-content" className="scroll-mt-24">
        <ContentStrategyPanel key={`${selected.id}-content`} projectId={selected.id} />
      </div>
      <div id="startup-offer" className="scroll-mt-24">
        <OfferPanel key={`${selected.id}-offer`} projectId={selected.id} />
      </div>
      <div id="startup-conversion" className="scroll-mt-24">
        <ConversionPanel key={`${selected.id}-conversion`} projectId={selected.id} />
      </div>
      <div id="startup-pack" className="scroll-mt-24">
        <RevenuePackPanel key={`${selected.id}-pack`} projectId={selected.id} />
      </div>
      <div id="startup-launch" className="scroll-mt-24">
        <LaunchPanel key={`${selected.id}-launch`} projectId={selected.id} />
      </div>

      <div id="startup-intake" className="scroll-mt-24 grid gap-6 lg:grid-cols-5">
        <form
          className="rounded-2xl border border-border bg-card p-5 lg:col-span-3"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <label className="block text-sm font-semibold text-foreground" htmlFor="startup-project-name">
            Project name
          </label>
          <input
            id="startup-project-name"
            value={name}
            maxLength={STARTUP_PROJECT_NAME_LIMIT}
            onChange={(event) => setName(event.target.value)}
            className={fieldClass}
          />
          <label className="mt-4 block text-sm font-semibold text-foreground" htmlFor="startup-project-status">
            Project status
          </label>
          <select
            id="startup-project-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as StartupProjectStatus)}
            className={fieldClass}
          >
            <option value="draft">Draft</option>
            <option value="in_progress">In progress</option>
            <option value="paused">Paused</option>
            <option value="archived">Archived</option>
          </select>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Saving an idea moves a draft to in progress. Paused and archived stay as you set them. Current stage: {stageLabel(selected.currentStage)}.
          </p>

          <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted">
            Profile {screenIndex + 1} of {INTAKE_SCREENS.length}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">{screen.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{screen.intro}</p>

          <div className="mt-4 space-y-4">
            {screen.fields.map((field) => (
              <ProfileField
                key={field}
                field={field}
                value={context[field]}
                onChange={(value) =>
                  field === "operatingCountry" ? updateOperatingCountry(value) : updateField(field, value)
                }
              />
            ))}
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="mt-3 text-sm text-primary">
              {notice}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
              disabled={saving || screenIndex === 0}
              onClick={() => void save(screenIndex - 1)}
            >
              Back
            </button>
            <button
              type="submit"
              className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              disabled={saving}
            >
              {saving ? "Saving…" : "Save"}
            </button>
            {screenIndex < INTAKE_SCREENS.length - 1 ? (
              <button
                type="button"
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60"
                disabled={saving}
                onClick={() => void save(screenIndex + 1)}
              >
                Save and continue
              </button>
            ) : null}
          </div>

          <div className="mt-6 border-t border-border pt-4">
            {confirmDelete ? (
              <div className="space-y-3">
                <p className="text-sm text-foreground">
                  Delete “{name.trim() || selected.name}” and its saved answers from your account?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    disabled={saving}
                    onClick={() => void removeProject()}
                  >
                    Delete project
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-border px-4 py-2 text-sm font-semibold"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Keep project
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="inline-flex items-center gap-2 text-sm font-semibold text-red-700 hover:underline"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4" />
                Delete project
              </button>
            )}
          </div>
        </form>

        <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <h2 className="font-semibold text-foreground">Recorded so far</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            These are your answers. They are not market research, a price validation, or a forecast.
          </p>
          {lines.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing recorded yet.</p>
          ) : (
            <dl className="mt-4 space-y-3">
              {lines.map((line) => (
                <div key={line.label}>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{line.label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{line.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}

function ProjectList({
  active,
  archived,
  onOpen,
}: {
  active: StartupProjectView[];
  archived: StartupProjectView[];
  onOpen: (project: StartupProjectView) => void;
}) {
  return (
    <div className="mt-4 space-y-4">
      {active.length > 0 ? (
        <ul className="space-y-2">
          {active.map((project) => (
            <li key={project.id}>
              <ProjectButton project={project} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No open projects. Archived projects are listed below.</p>
      )}
      {archived.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-foreground">Archived</h3>
          <ul className="mt-2 space-y-2">
            {archived.map((project) => (
              <li key={project.id}>
                <ProjectButton project={project} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function ProjectButton({
  project,
  onOpen,
}: {
  project: StartupProjectView;
  onOpen: (project: StartupProjectView) => void;
}) {
  const country = project.context.operatingCountry
    ? countryOptionLabel(project.context.operatingCountry)
    : "Country not set";
  return (
    <button
      type="button"
      onClick={() => onOpen(project)}
      className="w-full rounded-xl border border-border px-3 py-3 text-left hover:border-primary/50"
    >
      <span className="block font-semibold text-foreground">{project.name}</span>
      <span className="mt-1 block text-sm text-muted">
        {project.statusText} · {country} · {project.progressFilled}/{project.progressTotal} recorded
      </span>
    </button>
  );
}

function ProfileField({
  field,
  value,
  onChange,
}: {
  field: keyof StartupContext;
  value: string;
  onChange: (value: string) => void;
}) {
  const copy = FIELD_COPY[field];
  const id = `startup-${field}`;

  return (
    <div>
      <label className="block text-sm font-semibold text-foreground" htmlFor={id}>
        {copy.label}
      </label>
      <p className="mt-1 text-xs leading-relaxed text-muted">{copy.hint}</p>
      {field === "operatingCountry" || field === "residenceCountry" ? (
        <CountrySelect
          id={id}
          value={value}
          allowEmpty
          onChange={onChange}
          className={fieldClass}
        />
      ) : field === "currency" ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          <option value="">Not sure yet</option>
          {STARTUP_CURRENCIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.code} — {item.name} ({item.symbol})
            </option>
          ))}
        </select>
      ) : field === "industry" ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          <option value="">Not sure yet</option>
          {profileCategories.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      ) : field === "businessModel" ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          <option value="">Not sure yet</option>
          {BUSINESS_MODELS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      ) : field === "businessStage" ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          <option value="">Not sure yet</option>
          {BUSINESS_STAGES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      ) : field === "team" ? (
        <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          <option value="">Not sure yet</option>
          {TEAM_SHAPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      ) : copy.kind === "long" ? (
        <textarea
          id={id}
          value={value}
          rows={4}
          onChange={(event) => onChange(event.target.value)}
          className={fieldClass}
        />
      ) : (
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={fieldClass}
        />
      )}
    </div>
  );
}
