import { z } from "zod";
import type { Paper } from "../types";
import { fetchCandidates, fetchLabPosts, resolves } from "./collect";
import { chatJson, chatJsonPreferred, modelName } from "./model";
import { authorsShort, checkEvidence, checkFields, LIMITS, linksIn, tidyNumbers } from "./rigor";
import { listingWindow, longDate } from "./time";
import type { DailyDigest, DigestItem, NotableItem } from "./types";

const SIGNAL = /\b(benchmark|state[- ]of[- ]the[- ]art|outperform|scaling|large language model|llm|agent|reinforcement learning|reasoning|alignment|safety|interpretab|multimodal|vision-language|diffusion|robot|open[- ]source|we release|code is available|pre-?train|post-?train|fine-?tun|evaluation|theor)/gi;

// Major labs and groups, as named in the paper's own abstract, comment, author list or project links.
const LAB_NAMES: [string, RegExp][] = [
  ["Google", /\b(google|deepmind|gemini team)\b|research\.google|deepmind\.google|github\.com\/google/i],
  ["Meta", /\b(meta ai|meta fair|fair at meta|meta superintelligence|meta platforms)\b|ai\.meta\.com|facebookresearch/i],
  ["OpenAI", /\bopenai\b/i],
  ["Anthropic", /\banthropic\b/i],
  ["Microsoft", /\bmicrosoft\b|microsoft\.github\.io|github\.com\/microsoft/i],
  ["NVIDIA", /\bnvidia\b|nvlabs|research\.nvidia/i],
  ["Apple", /\bapple\b(?! ?(fruit|leaf|orchard|disease))|machinelearning\.apple/i],
  ["Amazon", /\b(amazon|aws)\b|amazon-science/i],
  ["Alibaba/Qwen", /\b(alibaba|qwen team|tongyi)\b|qwenlm/i],
  ["DeepSeek", /\bdeepseek-ai\b|\bdeepseek team\b/i],
  ["ByteDance", /\b(bytedance|seed team)\b/i],
  ["Tencent", /\btencent\b/i],
  ["Mistral", /\bmistral ai\b/i],
  ["Ai2", /\b(allen institute|ai2)\b|allenai/i],
  ["Hugging Face", /\bhugging ?face (team|research)\b/i],
  ["Salesforce", /\bsalesforce\b/i],
  ["IBM", /\bibm research\b/i],
];
const UNIVERSITY = /\b(stanford|berkeley|\bmit\b|carnegie mellon|\bcmu\b|princeton|harvard|oxford|cambridge|eth zurich|epfl|mila|tsinghua|peking university|university of washington|nyu|toronto|vector institute)\b/i;
const BENCH = /\b(benchmark|leaderboard|evaluation (suite|framework|protocol)|we evaluate \d+|across \d+ (models|llms|tasks|benchmarks|environments)|scaling laws?|empirical study|systematic(ally)? (study|evaluat))/i;

export type Signals = { labs: string[]; university: boolean; benchmark: boolean; crossDomain: boolean; team: number; code: boolean };

/** Free, metadata-only importance hints (arXiv abstract, comment, authors, categories, links). */
export function signals(paper: Paper): Signals {
  const text = `${paper.abstract} ${paper.comment ?? ""} ${paper.authors.join(", ")}`;
  const labs = LAB_NAMES.filter(([, re]) => re.test(text)).map(([name]) => name);
  const nonCs = paper.categories.some((c) => !c.startsWith("cs."));
  const csCount = paper.categories.filter((c) => c.startsWith("cs.")).length;
  return {
    labs,
    university: UNIVERSITY.test(text),
    benchmark: BENCH.test(`${paper.title} ${paper.abstract}`),
    crossDomain: nonCs || csCount >= 3,
    team: paper.authors.length,
    code: /github\.com|github\.io|huggingface\.co|project page|code (is|will be) (publicly )?available|we release|open-source/i.test(text),
  };
}

function tagLine(paper: Paper): string {
  const sig = signals(paper);
  const tags = [
    sig.labs.length ? `lab:${sig.labs.join("/")}` : "",
    sig.university ? "major-university" : "",
    sig.benchmark ? "benchmark/eval" : "",
    sig.crossDomain ? `cross-domain:${paper.categories.slice(0, 4).join(",")}` : "",
    sig.team >= 10 ? `team:${sig.team}` : "",
    sig.code ? "code/data" : "",
  ].filter(Boolean);
  return tags.length ? `[${tags.join("; ")}]` : "[]";
}

/** Cheap pre-ranking so the model sees a few hundred candidates, not thousands. */
export function prefilter(papers: Paper[], keep = 560): Paper[] {
  const scored = papers.map((paper) => {
    const text = `${paper.title} ${paper.abstract}`;
    const sig = signals(paper);
    let score = Math.min((text.match(SIGNAL) ?? []).length, 8);
    score += Math.min((paper.abstract.match(/\d+(?:\.\d+)?\s?%|\d+(?:\.\d+)?[×x]\b|\b\d+(?:\.\d+)?B\b/g) ?? []).length, 4);
    if (sig.code) score += 2;
    if (sig.labs.length) score += 3;
    if (sig.university) score += 1;
    if (sig.benchmark) score += 2;
    if (sig.crossDomain) score += 1;
    if (/accepted|neurips|icml|iclr|cvpr|acl|emnlp|corl|icra|rss\b/i.test(paper.comment ?? "")) score += 1;
    score += Math.min(paper.authors.length, 16) / 4;
    score += Math.min(paper.categories.length, 4) / 2;
    if (paper.abstract.length < 500) score -= 2;
    return { paper, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, keep).map((row) => row.paper);
}

const RANK_SYSTEM = `You are the editor of a rigorous, hype-free daily AI research digest for researchers and builders.
From a list of new arXiv papers, pick the most important ones for a general AI research audience.
Prefer: results that change how people build, train, evaluate or deploy AI systems; new benchmarks that expose real failures; safety, alignment and interpretability work with concrete findings; efficiency results with clear numbers; strong robotics and multimodal results; theory with practical consequences.
Avoid: narrow applications, incremental tweaks, surveys, position papers without results, and duplicates of the same idea.
Each line carries metadata tags taken from arXiv (not judgments): lab (a major lab or group is named), major-university, benchmark/eval, cross-domain (categories), team size, code/data released.
Weigh them as signals of likely influence: work from major labs and groups, new benchmarks or evaluations that many will use, results that cross subfields (e.g. robotics + language, theory + training practice), and large teams. The finding itself still matters most; a tag never rescues an incremental paper.
Keep variety across subfields: robotics and embodied AI, training and scaling science, LLM reasoning and agents, multimodal, safety and interpretability, efficiency. Judge only from the text given. Return JSON only.`;

const WRITE_SYSTEM = `You write a compact, rigorous, hype-free AI research digest from arXiv abstracts. Minimal words, full context.
Hard rules:
- Use ONLY facts stated in the given title, abstract and comment. Never add outside knowledge, affiliations, or results.
- Copy every number exactly as written in the abstract (same digits). Never compute, round, or convert numbers. If the abstract has no numbers, describe the result without numbers.
- No hype or soft-hype words (groundbreaking, breakthrough, revolutionary, unprecedented, remarkable, significant(ly), drastic(ally), dramatic(ally), critical, crucial, vital, pivotal, powerful, novel, robust, superior, impressive, transformative, seamless). Do not say "state of the art" unless the abstract does.
- No links, no author names, no markdown.
- Word limits: headline <= 12 words (a plain finding, not a title); keyResult <= 25 words (the main measured result, with numbers if any); method <= 20 words; why <= 20 words (why it matters to builders or researchers); limits <= 20 words.
- limits must name the paper's stated scope and setting in its own terms: which benchmarks or datasets (by name), how many tasks, models or environments, which model sizes or families, simulation vs real robots, languages, theory vs experiment, what was not compared. Never write generic phrases like "specific tasks", "certain models" or "limited settings".
- Keep units with numbers exactly as the abstract has them (%, ×, B, pp, points). Write ranges exactly ("94–98%"), never "over 94-98%".
- Notable mentions: result <= 25 words; caveat <= 15 words.
- evidence is one of: established (proof or settled result), promising (careful empirical result needing more checks), preliminary (early, small or narrow evidence), speculative (idea or thin support).
Return JSON only.`;

const pickSchema = z.object({ picks: z.array(z.object({ id: z.string() })).min(1) });
const writeSchema = z.object({
  items: z.array(
    z.object({ id: z.string(), headline: z.string(), keyResult: z.string(), method: z.string(), why: z.string(), limits: z.string(), evidence: z.string() }),
  ),
  notable: z
    .array(z.object({ id: z.string(), result: z.string(), caveat: z.string() }))
    .default([]),
});

function sourceText(paper: Paper): string {
  return `${paper.title}\n${paper.abstract}\n${paper.comment ?? ""}`;
}

async function projectLink(paper: Paper): Promise<string | null> {
  const links = linksIn(`${paper.abstract} ${paper.comment ?? ""}`).slice(0, 3);
  for (const url of links) if (await resolves(url)) return url;
  return null;
}

export type GenerateOptions = { log?: (line: string) => void; catchUp?: boolean };

type Written = z.infer<typeof writeSchema>;
type WrittenItem = Written["items"][number];
type WrittenNotable = Written["notable"][number];

const REWRITE_SYSTEM = `You fix entries in a compact, rigorous, hype-free AI research digest. Each entry failed specific checks, listed with it.
Rewrite only what is needed to pass: shorten to the word limits, replace hype or soft-hype words with plain, measurable wording, keep units with numbers exactly as the abstract writes them (%, ×, B, pp), write ranges exactly ("94–98%"), and make limits name the abstract's stated scope (benchmark names, task or model counts, model sizes, simulation vs real).
Use ONLY facts and numbers stated in the given abstract. Do not change the meaning. Return JSON only.`;

const cleanId = (id: string) => id.replace(/^arxiv:/i, "").replace(/v\d+$/, "");

export async function generateDigest(date: string, options: GenerateOptions = {}): Promise<DailyDigest> {
  const runLog: string[] = [];
  const log = (line: string) => {
    runLog.push(line);
    options.log?.(line);
  };
  const window = listingWindow(date, options.catchUp ?? false);
  const generatedAt = new Date();
  const [papers, labs] = await Promise.all([
    fetchCandidates(window.from, window.to),
    fetchLabPosts(window.labsFrom, generatedAt).catch(() => ({ posts: [], checked: [], failed: ["all lab feeds"] })),
  ]);
  log(`window=${window.label}${window.catchUp ? " (catch-up)" : ""} candidates=${papers.length} labs=${labs.posts.length}`);
  if (papers.length < 10) throw new Error(`Only ${papers.length} arXiv papers found for ${window.label}; not writing a digest.`);
  const byId = new Map(papers.map((paper) => [paper.id, paper]));

  // 1) Rank in two rounds: chunks of the pre-filtered shortlist (short snippets + metadata tags, default model, in parallel),
  //    then finalists with full abstracts (preferred stronger free model).
  const models = new Set<string>();
  const shortlist = prefilter(papers);
  // Deal the shortlist round-robin so every chunk mixes high- and low-scored papers.
  const chunkCount = Math.max(1, Math.ceil(shortlist.length / 140));
  const chunks: Paper[][] = Array.from({ length: chunkCount }, () => []);
  shortlist.forEach((paper, i) => chunks[i % chunkCount].push(paper));
  const PER_CHUNK = 15;
  const rounds = await Promise.all(
    chunks.map(async (chunk) => {
      const listing = chunk
        .map((paper) => `${paper.id} | ${tagLine(paper)} | ${paper.title.replace(/\s+/g, " ")} | ${paper.abstract.replace(/\s+/g, " ").slice(0, 260)}`)
        .join("\n");
      try {
        const json = await chatJson(RANK_SYSTEM, `Pick the ${PER_CHUNK} most important papers in this list, best first. Return {"picks":[{"id":"<arXiv id>"}]}.\n\n${listing}`);
        models.add(modelName());
        return pickSchema.parse(json).picks.map((pick) => cleanId(pick.id));
      } catch (error) {
        log(`rank chunk failed: ${error instanceof Error ? error.message : "error"}`);
        return [];
      }
    }),
  );
  const finalists: string[] = [];
  // Interleave chunk picks so a failed or weak chunk does not crowd out the others.
  for (let rank = 0; rank < PER_CHUNK; rank += 1) {
    for (const round of rounds) {
      const id = round[rank];
      if (id && byId.has(id) && !finalists.includes(id)) finalists.push(id);
    }
  }
  // The strongest metadata-scored papers always reach the final round, even if a chunk call skipped them.
  for (const paper of shortlist.slice(0, 8)) if (!finalists.includes(paper.id)) finalists.push(paper.id);
  log(`finalists=${finalists.length}: ${finalists.join(" ")}`);
  if (finalists.length < 6) throw new Error("The model picked too few valid arXiv ids; not writing a digest.");

  // Final ranking: three independent orderings of the finalists (full abstracts), merged by Borda count.
  // The first uses the preferred stronger free model when it answers; the others the default model.
  const listingFor = (ids: string[]) =>
    ids
      .map((id) => {
        const paper = byId.get(id)!;
        return `${id} | ${tagLine(paper)} | ${paper.title.replace(/\s+/g, " ")} | ${paper.abstract.replace(/\s+/g, " ").slice(0, 900)}`;
      })
      .join("\n\n");
  const rotate = (ids: string[], k: number) => ids.map((_, i) => ids[(i + k) % ids.length]);
  const orders = [finalists, [...finalists].reverse(), rotate(finalists, Math.floor(finalists.length / 2))];
  const ask = (ids: string[]) =>
    `Rank the 14 most important of these finalists for today's digest, best first. Return {"picks":[{"id":"<arXiv id>"}]}.\n\n${listingFor(ids)}`;
  const finalRounds = await Promise.all(
    orders.map(async (ids, i) => {
      try {
        if (i === 0) return await chatJsonPreferred(RANK_SYSTEM, ask(ids), 120_000, log);
        return { json: await chatJson(RANK_SYSTEM, ask(ids)), model: modelName() };
      } catch (error) {
        log(`final rank ${i} failed: ${error instanceof Error ? error.message : "error"}`);
        return null;
      }
    }),
  );
  const borda = new Map<string, number>();
  const rankModels: string[] = [];
  for (const round of finalRounds) {
    if (!round) continue;
    const parsed = pickSchema.safeParse(round.json);
    if (!parsed.success) continue;
    models.add(round.model);
    rankModels.push(round.model);
    const ids = [...new Set(parsed.data.picks.map((pick) => cleanId(pick.id)))].filter((id) => finalists.includes(id)).slice(0, 14);
    ids.forEach((id, i) => borda.set(id, (borda.get(id) ?? 0) + (14 - i)));
  }
  // Blend in free metadata priors (named major lab/group, benchmark/eval, cross-domain, team size) and the
  // first-round position, so one weak ranking call cannot bury a strong, widely relevant paper.
  const prior = (id: string) => {
    const sig = signals(byId.get(id)!);
    let score = 0;
    if (sig.labs.length) score += 5;
    if (sig.university) score += 1;
    if (sig.benchmark) score += 2;
    if (sig.crossDomain) score += 2;
    if (sig.team >= 10) score += 2;
    if (sig.code) score += 1;
    const position = finalists.indexOf(id);
    score += Math.max(0, 6 - Math.floor(position / chunkCount));
    return score;
  };
  const scored = finalists.map((id) => ({ id, score: (borda.get(id) ?? 0) + prior(id), votes: borda.get(id) ?? 0 }));
  const picks = scored
    .filter((row) => row.votes > 0 || row.score >= 14)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.id)
    .slice(0, 14);
  const finalRound = { model: rankModels.join("/") || "none" };
  log(`picked=${picks.length} rankModels=${finalRound.model}: ${picks.join(" ")}`);
  if (picks.length < 6) throw new Error("The model picked too few valid arXiv ids; not writing a digest.");

  // 2) Write the entries from full abstracts.
  const dossier = (ids: string[]) =>
    ids
      .map((id) => {
        const paper = byId.get(id)!;
        return `ID: ${id}\nTITLE: ${paper.title}\nABSTRACT: ${paper.abstract}\nCOMMENT: ${paper.comment ?? "none"}`;
      })
      .join("\n\n---\n\n");
  const writeRound = await chatJsonPreferred(
    WRITE_SYSTEM,
    `Write 8 main items (keep the given order of importance) and up to 6 notable mentions from the remaining papers. Use each ID once.
Return {"items":[{"id","headline","keyResult","method","why","limits","evidence"}],"notable":[{"id","result","caveat"}]}.\n\n${dossier(picks)}`,
    150_000,
    log,
  );
  models.add(writeRound.model);
  const written = writeSchema.parse(writeRound.json);
  log(`written items=${written.items.length} notable=${written.notable.length} writeModel=${writeRound.model}`);

  // 3) Rigor checks: ids from the candidate set, numbers from the abstract, word limits, units, no hype, specific limits.
  const dropped: { id: string; reason: string }[] = [];
  const notes: string[] = [];
  let numbersChecked = 0;
  let linksChecked = 0;
  const itemFields = (e: WrittenItem) => ({
    headline: tidyNumbers(e.headline),
    keyResult: tidyNumbers(e.keyResult),
    method: tidyNumbers(e.method),
    why: tidyNumbers(e.why),
    limits: tidyNumbers(e.limits),
  });
  const notableFields = (e: WrittenNotable) => ({ result: tidyNumbers(e.result), caveat: tidyNumbers(e.caveat) });

  type Slot = { kind: "item" | "notable"; id: string; entry: WrittenItem | WrittenNotable; ok: boolean; reason?: string; fixable: boolean };
  const seen = new Set<string>();
  const slots: Slot[] = [];
  const evaluate = (kind: Slot["kind"], entry: WrittenItem | WrittenNotable): Slot => {
    const id = cleanId(entry.id);
    const paper = byId.get(id);
    if (!paper || !picks.includes(id) || seen.has(id)) return { kind, id, entry, ok: false, reason: "id not in today's candidate set or repeated", fixable: false };
    const fields = kind === "item" ? itemFields(entry as WrittenItem) : notableFields(entry as WrittenNotable);
    const check = checkFields(fields, LIMITS, sourceText(paper));
    numbersChecked += check.numbers;
    return { kind, id, entry, ok: check.ok, reason: check.reason, fixable: check.fixable };
  };
  for (const entry of written.items) {
    const slot = evaluate("item", entry);
    if (slot.reason !== "id not in today's candidate set or repeated") seen.add(slot.id);
    slots.push(slot);
  }
  for (const entry of written.notable) {
    const slot = evaluate("notable", entry);
    if (slot.reason !== "id not in today's candidate set or repeated") seen.add(slot.id);
    slots.push(slot);
  }

  // 3b) One-shot rewrite for entries that failed fixable checks (length, hype, units, ranges, generic limits).
  const toFix = slots.filter((slot) => !slot.ok && slot.fixable);
  let rewritten = 0;
  if (toFix.length) {
    const request = toFix
      .map((slot) => {
        const paper = byId.get(slot.id)!;
        const limits =
          slot.kind === "item"
            ? `headline<=${LIMITS.headline - 2}, keyResult<=${LIMITS.keyResult - 5}, method<=${LIMITS.method - 6}, why<=${LIMITS.why - 6}, limits<=${LIMITS.limits - 6} words`
            : `result<=${LIMITS.result - 5}, caveat<=${LIMITS.caveat - 5} words`;
        return `KIND: ${slot.kind}\nID: ${slot.id}\nPROBLEMS: ${slot.reason}\nWORD LIMITS: ${limits}\nCURRENT: ${JSON.stringify(slot.entry)}\nTITLE: ${paper.title}\nABSTRACT: ${paper.abstract}\nCOMMENT: ${paper.comment ?? "none"}`;
      })
      .join("\n\n---\n\n");
    try {
      const fix = await chatJsonPreferred(
        REWRITE_SYSTEM,
        `Rewrite each entry below. Return {"items":[{"id","headline","keyResult","method","why","limits","evidence"}],"notable":[{"id","result","caveat"}]} with items for KIND item and notable for KIND notable.\n\n${request}`,
        120_000,
        log,
      );
      models.add(fix.model);
      const fixed = writeSchema.parse(fix.json);
      const fixes = new Map<string, WrittenItem | WrittenNotable>();
      for (const e of fixed.items) fixes.set(`item:${cleanId(e.id)}`, e);
      for (const e of fixed.notable) fixes.set(`notable:${cleanId(e.id)}`, e);
      for (const slot of toFix) {
        const replacement = fixes.get(`${slot.kind}:${slot.id}`);
        if (!replacement) continue;
        const merged = slot.kind === "item" ? { ...(slot.entry as WrittenItem), ...replacement, id: slot.id } : { ...replacement, id: slot.id };
        seen.delete(slot.id);
        const again = evaluate(slot.kind, merged as WrittenItem | WrittenNotable);
        seen.add(slot.id);
        if (again.ok) {
          notes.push(`${slot.id}: rewritten to pass checks (${slot.reason})`);
          Object.assign(slot, again);
          rewritten += 1;
        } else {
          slot.reason = `after rewrite: ${again.reason}`;
        }
      }
    } catch (error) {
      log(`rewrite pass failed: ${error instanceof Error ? error.message : "error"}`);
    }
  }
  log(`rigor: fixable=${toFix.length} rewritten=${rewritten}`);

  const used = new Set<string>();
  const items: DigestItem[] = [];
  const notable: NotableItem[] = [];
  for (const slot of slots) {
    if (!slot.ok) {
      dropped.push({ id: slot.id, reason: slot.kind === "notable" ? `notable: ${slot.reason}` : (slot.reason ?? "failed checks") });
      continue;
    }
    if (used.has(slot.id)) continue;
    const paper = byId.get(slot.id)!;
    if (slot.kind === "item") {
      if (items.length >= 8) continue;
      const entry = slot.entry as WrittenItem;
      const evidence = checkEvidence(entry.evidence, sourceText(paper));
      if (evidence.note) notes.push(`${slot.id}: ${evidence.note}`);
      used.add(slot.id);
      items.push({
        n: items.length + 1,
        id: slot.id,
        title: paper.title,
        authorsShort: authorsShort(paper.authors),
        submitted: paper.published.slice(0, 10),
        ...itemFields(entry),
        evidence: evidence.status,
        paperUrl: `https://arxiv.org/abs/${slot.id}`,
        projectUrl: null,
      });
    } else {
      if (notable.length >= 6) continue;
      used.add(slot.id);
      notable.push({
        id: slot.id,
        title: paper.title,
        authorsShort: authorsShort(paper.authors),
        submitted: paper.published.slice(0, 10),
        ...notableFields(slot.entry as WrittenNotable),
        paperUrl: `https://arxiv.org/abs/${slot.id}`,
        projectUrl: null,
      });
    }
  }
  if (items.length < 3) throw new Error(`Only ${items.length} items passed the rigor checks; not publishing a digest.`);
  if (items.length < 5) notes.push(`Only ${items.length} items passed the rigor checks today.`);

  // 4) Links: arXiv pages must resolve; project links come only from the paper's own text and must resolve.
  await Promise.all(
    [...items, ...notable].map(async (row) => {
      const paper = byId.get(row.id)!;
      linksChecked += 1;
      if (!(await resolves(row.paperUrl))) notes.push(`${row.id}: arXiv page did not answer during the check`);
      row.projectUrl = await projectLink(paper);
      if (row.projectUrl) linksChecked += 1;
    }),
  );

  const posts = labs.posts.slice(0, 8);
  const checkedNames = labs.checked.join(", ");
  const line = posts.length
    ? `Lab blogs since ${window.labsFrom.toISOString().slice(0, 10)}: ${posts.length} new post${posts.length === 1 ? "" : "s"} (below).`
    : `No new research posts from ${checkedNames || "the lab feeds"} turned up since the last digest.`;
  const failedNote = labs.failed.length ? ` Could not check: ${labs.failed.join(", ")}.` : "";

  return {
    version: 1,
    date,
    header: `AI research daily digest — ${longDate(date)} (America/Toronto)`,
    coverage: `Coverage: arXiv cs.AI/LG/CL/CV/RO, submissions ${window.label}${window.catchUp ? " (includes the previous listing, which had no digest)" : ""} · ${papers.length} papers scanned · summaries from abstracts only.`,
    window: { from: window.from.toISOString(), to: window.to.toISOString(), label: window.label },
    scanned: papers.length,
    items,
    notable,
    labs: { checked: labs.checked, failed: labs.failed, posts, line: line + failedNote },
    model: [...models].join(" + "),
    generatedAt: generatedAt.toISOString(),
    rigor: { dropped, numbersChecked, linksChecked, notes, log: runLog },
  };
}
