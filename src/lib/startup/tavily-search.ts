import { countryOptionLabel } from "@/lib/countries";
import { profileCategories } from "@/lib/profile-data";
import type { ResearchSource } from "@/lib/startup/market-signal";
import type { StartupContext } from "@/lib/startup/context";

const SEARCH_URL = "https://api.tavily.com/search";

export function isTavilyConfigured(): boolean {
  return Boolean(process.env.TAVILY_API_KEY?.trim());
}

export function searchFingerprint(context: StartupContext, note: string): string {
  return [
    context.businessIdea.trim(),
    context.productOrService.trim(),
    context.operatingCountry.trim(),
    context.targetMarket.trim(),
    context.industry.trim(),
    note.trim(),
  ]
    .join("\n")
    .slice(0, 2000);
}

export function buildSearchQueries(context: StartupContext, note: string): string[] {
  const country = context.operatingCountry.trim()
    ? countryOptionLabel(context.operatingCountry)
    : context.targetMarket.trim() || "international market";
  const idea = context.businessIdea.trim().slice(0, 160);
  const offer = context.productOrService.trim().slice(0, 120);
  const industry = profileCategories.find((item) => item.value === context.industry)?.label ?? "";
  const extra = note.trim().slice(0, 80);
  const first = [idea, industry, country, extra].filter(Boolean).join(" ");
  const second = [offer || idea, country, "alternatives"].filter(Boolean).join(" ");
  return [...new Set([first, second].map((query) => query.slice(0, 360)).filter(Boolean))].slice(0, 2);
}

function safeUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function publishedDate(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) return "Date not provided by the source.";
  return value.trim().slice(0, 80);
}

export async function searchTavily(query: string): Promise<
  | { ok: true; sources: ResearchSource[]; credits: number }
  | { ok: false; reason: "missing-key" | "provider" }
> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return { ok: false, reason: "missing-key" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(SEARCH_URL, {
      method: "POST",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        topic: "general",
        max_results: 4,
        include_answer: false,
        include_raw_content: false,
        include_images: false,
        include_published_date: true,
        include_usage: true,
        auto_parameters: false,
      }),
    });
    if (!response.ok) return { ok: false, reason: "provider" };
    const body = (await response.json()) as {
      results?: unknown;
      usage?: { credits?: unknown };
    };
    const credits = typeof body.usage?.credits === "number" && body.usage.credits > 0 ? body.usage.credits : 1;
    const sources: ResearchSource[] = [];
    if (Array.isArray(body.results)) {
      for (const entry of body.results) {
        if (!entry || typeof entry !== "object") continue;
        const row = entry as Record<string, unknown>;
        const url = safeUrl(row.url);
        const title = typeof row.title === "string" ? row.title.trim().slice(0, 180) : "";
        const excerpt = typeof row.content === "string" ? row.content.trim().slice(0, 400) : "";
        if (!url || !title) continue;
        sources.push({
          title,
          url,
          publishedDate: publishedDate(row.published_date),
          excerpt,
          query,
        });
      }
    }
    return { ok: true, sources, credits };
  } catch {
    return { ok: false, reason: "provider" };
  } finally {
    clearTimeout(timeout);
  }
}

export async function collectTavilySources(queries: string[], limit: number): Promise<{
  sources: ResearchSource[];
  credits: number;
  failed: boolean;
}> {
  const sources: ResearchSource[] = [];
  const seen = new Set<string>();
  let credits = 0;
  let failed = false;
  for (const query of queries.slice(0, limit)) {
    const result = await searchTavily(query);
    if (!result.ok) {
      failed = true;
      break;
    }
    credits += result.credits;
    for (const source of result.sources) {
      if (seen.has(source.url)) continue;
      seen.add(source.url);
      sources.push(source);
    }
    if (credits >= limit) break;
  }
  return { sources: sources.slice(0, 8), credits, failed };
}
