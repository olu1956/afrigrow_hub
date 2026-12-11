import type { ChatTurn } from "@/lib/assistant/types";

type ProviderResult = { ok: true; text: string } | { ok: false; reason: "missing-key" | "provider" };

export function isAiProviderConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY?.trim());
}

/**
 * OpenAI-compatible chat completions. Isolated so the provider can change
 * without touching the page. `store: false` asks APIs that support it not to
 * retain the completion. AfriGrow must still confirm the provider's terms.
 */
export async function completeWithProvider(input: {
  system: string;
  messages: ChatTurn[];
  temperature?: number;
  timeoutMs?: number;
  jsonObject?: boolean;
}): Promise<ProviderResult> {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) return { ok: false, reason: "missing-key" };

  const base = (process.env.AI_API_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
    /\/$/,
    "",
  );
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";
  const temperature = input.temperature ?? 0.2;
  const timeoutMs = input.timeoutMs ?? 20_000;

  const first = await requestCompletion({
    apiKey,
    base,
    model,
    temperature,
    timeoutMs,
    jsonObject: Boolean(input.jsonObject),
    system: input.system,
    messages: input.messages,
  });
  if (first.ok || !input.jsonObject || first.status !== 400) {
    return first.ok ? { ok: true, text: first.text } : { ok: false, reason: "provider" };
  }

  const second = await requestCompletion({
    apiKey,
    base,
    model,
    temperature,
    timeoutMs,
    jsonObject: false,
    system: input.system,
    messages: input.messages,
  });
  return second.ok ? { ok: true, text: second.text } : { ok: false, reason: "provider" };
}

async function requestCompletion(input: {
  apiKey: string;
  base: string;
  model: string;
  temperature: number;
  timeoutMs: number;
  jsonObject: boolean;
  system: string;
  messages: ChatTurn[];
}): Promise<{ ok: true; text: string; status: number } | { ok: false; status: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs);

  try {
    const response = await fetch(`${input.base}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: input.model,
        temperature: input.temperature,
        store: false,
        ...(input.jsonObject ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: input.system },
          ...input.messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
        ],
      }),
    });

    if (!response.ok) return { ok: false, status: response.status };
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) return { ok: false, status: response.status };
    return { ok: true, text, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timeout);
  }
}
