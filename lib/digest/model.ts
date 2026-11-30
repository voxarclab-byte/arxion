import { getAiConfig } from "../ai";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** One JSON-returning chat call to the configured OpenAI-compatible provider (Gemini free tier in production). */
export async function chatJson(system: string, user: string, timeoutMs = 120_000, model?: string, attempts = 3, extra: Record<string, unknown> = {}): Promise<unknown> {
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
    ...extra,
  };
  let lastError = "";
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const response = await fetch(`${config.base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
      body: JSON.stringify(attempts > 1 && attempt === attempts - 1 ? { ...body, response_format: undefined, reasoning_effort: undefined } : body),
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
    // Quick mode (preferred models): no waiting on quota; retry a 400 once without JSON mode.
    if (attempts < 3 && response.status === 503 && attempt === 0) {
      await sleep(6_000);
      continue;
    }
    if (attempts < 3 && response.status !== 400) break;
    if (response.status === 429 || response.status >= 500) await sleep(15_000 * (attempt + 1));
    else if (attempt === 0 && response.status === 400) continue;
    else break;
  }
  throw new Error(lastError || "Model request failed");
}

export function modelName(): string {
  return getAiConfig()?.model ?? "none";
}

const recentFailures = new Map<string, number>();

/**
 * Stronger free-tier models for the final ranking, writing and rewrite passes.
 * ARXION_DIGEST_MODEL is a comma-separated preference list (e.g. "gemini-3.8-flash,gemini-3.6-flash").
 * Each preferred model gets one quick try (quota errors are not retried); ARXION_MODEL is the fallback.
 */
export async function chatJsonPreferred(
  system: string,
  user: string,
  timeoutMs = 120_000,
  log?: (line: string) => void,
): Promise<{ json: unknown; model: string }> {
  const preferred = (process.env.ARXION_DIGEST_MODEL ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  for (const model of preferred) {
    // A model that just failed (quota, timeout, unknown name) is skipped for the rest of the run.
    const failedAt = recentFailures.get(model);
    if (failedAt && Date.now() - failedAt < 15 * 60_000) continue;
    try {
      return { json: await chatJson(system, user, Math.min(timeoutMs, 100_000), model, 2, { reasoning_effort: "low" }), model };
    } catch (error) {
      recentFailures.set(model, Date.now());
      log?.(`preferred model ${model} unavailable: ${error instanceof Error ? error.message : "error"}`);
    }
  }
  return { json: await chatJson(system, user, timeoutMs), model: modelName() };
}
