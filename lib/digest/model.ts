import { getAiConfig } from "../ai";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One JSON-returning chat call to the configured OpenAI-compatible provider (Gemini free tier in production). */
export async function chatJson(system: string, user: string, timeoutMs = 120_000, model?: string): Promise<unknown> {
  const config = getAiConfig();
  if (!config) throw new Error("No AI key is configured, so Arxion will not write a digest.");
  const body = {
    model: model || config.model,
    temperature: 0.2,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
  };
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(`${config.base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
      body: JSON.stringify(attempt === 2 ? { ...body, response_format: undefined } : body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) {
      const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content ?? "";
      const json = content.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
      try {
        return JSON.parse(json);
      } catch {
        lastError = "The model did not return valid JSON.";
        continue;
      }
    }
    // Never echo provider bodies wholesale: they can include request details.
    lastError = `Model request failed (${response.status})`;
    if (response.status === 429 || response.status >= 500) await sleep(15_000 * (attempt + 1));
    else if (attempt === 0 && response.status === 400) continue;
    else break;
  }
  throw new Error(lastError || "Model request failed");
}

export function modelName(): string {
  return getAiConfig()?.model ?? "none";
}

/** Optional stronger model for ranking/writing (ARXION_DIGEST_MODEL); falls back to ARXION_MODEL if it fails. */
export async function chatJsonPreferred(system: string, user: string, timeoutMs = 120_000): Promise<{ json: unknown; model: string }> {
  const preferred = process.env.ARXION_DIGEST_MODEL;
  if (preferred) {
    try {
      return { json: await chatJson(system, user, timeoutMs, preferred), model: preferred };
    } catch {
      // Fall through to the default model.
    }
  }
  return { json: await chatJson(system, user, timeoutMs), model: modelName() };
}
