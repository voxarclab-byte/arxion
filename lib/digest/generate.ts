import { z } from "zod";
import type { Paper } from "../types";
import { fetchCandidates, fetchLabPosts, resolves } from "./collect";
import { chatJsonPreferred } from "./model";
import { authorsShort, checkEvidence, checkFields, LIMITS, linksIn } from "./rigor";
import { listingWindow, longDate } from "./time";
import type { DailyDigest, DigestItem, NotableItem } from "./types";

const SIGNAL = /\b(benchmark|state[- ]of[- ]the[- ]art|outperform|scaling|large language model|llm|agent|reinforcement learning|reasoning|alignment|safety|interpretab|multimodal|vision-language|diffusion|robot|open[- ]source|we release|code is available|pre-?train|post-?train|fine-?tun|evaluation|theor)/gi;

/** Cheap pre-ranking so the model sees a few hundred candidates, not thousands. */
export function prefilter(papers: Paper[], keep = 420): Paper[] {
  const scored = papers.map((paper) => {
    const text = `${paper.title} ${paper.abstract}`;
    let score = Math.min((text.match(SIGNAL) ?? []).length, 8);
    score += Math.min((paper.abstract.match(/\d+(?:\.\d+)?\s?%|\d+(?:\.\d+)?[×x]\b|\b\d+(?:\.\d+)?B\b/g) ?? []).length, 4);
    if (/github\.com|github\.io|huggingface\.co|project page/i.test(`${paper.abstract} ${paper.comment ?? ""}`)) score += 2;
    if (/accepted|neurips|icml|iclr|cvpr|acl|emnlp|corl|icra/i.test(paper.comment ?? "")) score += 1;
    score += Math.min(paper.authors.length, 12) / 4;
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
Keep variety across subfields. Judge only from the text given. Return JSON only.`;

const WRITE_SYSTEM = `You write a compact, rigorous, hype-free AI research digest from arXiv abstracts. Minimal words, full context.
Hard rules:
- Use ONLY facts stated in the given title, abstract and comment. Never add outside knowledge, affiliations, or results.
- Copy every number exactly as written in the abstract (same digits). Never compute, round, or convert numbers. If the abstract has no numbers, describe the result without numbers.
- No hype words (groundbreaking, breakthrough, revolutionary, unprecedented, remarkable). Do not say "state of the art" unless the abstract does.
- No links, no author names, no markdown.
- Word limits: headline <= 12 words (a plain finding, not a title); keyResult <= 25 words (the main measured result, with numbers if any); method <= 20 words; why <= 20 words (why it matters to builders or researchers); limits <= 20 words (concrete limits visible from the abstract: simulation only, small task set, one model family, no comparison stated, theory only, etc.).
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

export type GenerateOptions = { log?: (line: string) => void };

export async function generateDigest(date: string, options: GenerateOptions = {}): Promise<DailyDigest> {
  const log = options.log ?? (() => {});
  const window = listingWindow(date);
  const generatedAt = new Date();
  const [papers, labs] = await Promise.all([
    fetchCandidates(window.from, window.to),
    fetchLabPosts(window.labsFrom, generatedAt).catch(() => ({ posts: [], checked: [], failed: ["all lab feeds"] })),
  ]);
  log(`candidates=${papers.length} labs=${labs.posts.length}`);
  if (papers.length < 10) throw new Error(`Only ${papers.length} arXiv papers found for ${window.label}; not writing a digest.`);
  const byId = new Map(papers.map((paper) => [paper.id, paper]));

  // 1) Rank in two rounds: chunks of the pre-filtered shortlist (short snippets), then finalists with full abstracts.
  const models = new Set<string>();
  const clean = (id: string) => id.replace(/^arxiv:/i, "").replace(/v\d+$/, "");
  const shortlist = prefilter(papers);
  const chunks: Paper[][] = [];
  for (let i = 0; i < shortlist.length; i += 140) chunks.push(shortlist.slice(i, i + 140));
  const finalists: string[] = [];
  for (const chunk of chunks) {
    const listing = chunk
      .map((paper) => `${paper.id} | ${paper.title.replace(/\s+/g, " ")} | ${paper.abstract.replace(/\s+/g, " ").slice(0, 260)}`)
      .join("\n");
    try {
      const round = await chatJsonPreferred(RANK_SYSTEM, `Pick the 10 most important papers in this list, best first. Return {"picks":[{"id":"<arXiv id>"}]}.\n\n${listing}`);
      models.add(round.model);
      for (const pick of pickSchema.parse(round.json).picks) {
        const id = clean(pick.id);
        if (byId.has(id) && !finalists.includes(id)) finalists.push(id);
      }
    } catch (error) {
      log(`rank chunk failed: ${error instanceof Error ? error.message : "error"}`);
    }
  }
  log(`finalists=${finalists.length}`);
  if (finalists.length < 6) throw new Error("The model picked too few valid arXiv ids; not writing a digest.");
  const finalListing = finalists
    .map((id) => {
      const paper = byId.get(id)!;
      return `${id} | ${paper.title.replace(/\s+/g, " ")} | ${paper.abstract.replace(/\s+/g, " ")}`;
    })
    .join("\n\n");
  const finalRound = await chatJsonPreferred(RANK_SYSTEM, `Rank the 14 most important of these finalists for today's digest, best first. Return {"picks":[{"id":"<arXiv id>"}]}.\n\n${finalListing}`);
  models.add(finalRound.model);
  const ranked = pickSchema.parse(finalRound.json);
  const picks = [...new Set(ranked.picks.map((pick) => clean(pick.id)))].filter((id) => finalists.includes(id)).slice(0, 14);
  log(`picked=${picks.length}`);
  if (picks.length < 6) throw new Error("The model picked too few valid arXiv ids; not writing a digest.");

  // 2) Write the entries from full abstracts.
  const dossier = picks
    .map((id) => {
      const paper = byId.get(id)!;
      return `ID: ${id}\nTITLE: ${paper.title}\nABSTRACT: ${paper.abstract}\nCOMMENT: ${paper.comment ?? "none"}`;
    })
    .join("\n\n---\n\n");
  const writeRound = await chatJsonPreferred(
      WRITE_SYSTEM,
      `Write 8 main items (keep the given order of importance) and up to 6 notable mentions from the remaining papers. Use each ID once.
Return {"items":[{"id","headline","keyResult","method","why","limits","evidence"}],"notable":[{"id","result","caveat"}]}.\n\n${dossier}`,
      150_000,
  );
  models.add(writeRound.model);
  const written = writeSchema.parse(writeRound.json);

  // 3) Rigor checks: ids from the candidate set, numbers from the abstract, word limits, no hype, metadata from arXiv.
  const dropped: { id: string; reason: string }[] = [];
  const notes: string[] = [];
  let numbersChecked = 0;
  let linksChecked = 0;
  const used = new Set<string>();
  const items: DigestItem[] = [];
  for (const entry of written.items) {
    const id = entry.id.replace(/^arxiv:/i, "").replace(/v\d+$/, "");
    const paper = byId.get(id);
    if (!paper || !picks.includes(id) || used.has(id)) {
      dropped.push({ id, reason: "id not in today's candidate set or repeated" });
      continue;
    }
    const fields = { headline: entry.headline, keyResult: entry.keyResult, method: entry.method, why: entry.why, limits: entry.limits };
    const check = checkFields(fields, LIMITS, sourceText(paper));
    numbersChecked += check.numbers;
    if (!check.ok) {
      dropped.push({ id, reason: check.reason ?? "failed checks" });
      continue;
    }
    if (items.length >= 8) continue;
    const evidence = checkEvidence(entry.evidence, sourceText(paper));
    if (evidence.note) notes.push(`${id}: ${evidence.note}`);
    used.add(id);
    items.push({
      n: items.length + 1,
      id,
      title: paper.title,
      authorsShort: authorsShort(paper.authors),
      submitted: paper.published.slice(0, 10),
      ...fields,
      evidence: evidence.status,
      paperUrl: `https://arxiv.org/abs/${id}`,
      projectUrl: null,
    });
  }
  const notable: NotableItem[] = [];
  for (const entry of written.notable) {
    const id = entry.id.replace(/^arxiv:/i, "").replace(/v\d+$/, "");
    const paper = byId.get(id);
    if (!paper || !picks.includes(id) || used.has(id)) {
      dropped.push({ id, reason: "notable id not in candidate set or repeated" });
      continue;
    }
    const check = checkFields({ result: entry.result, caveat: entry.caveat }, LIMITS, sourceText(paper));
    numbersChecked += check.numbers;
    if (!check.ok) {
      dropped.push({ id, reason: `notable: ${check.reason}` });
      continue;
    }
    if (notable.length >= 6) continue;
    used.add(id);
    notable.push({
      id,
      title: paper.title,
      authorsShort: authorsShort(paper.authors),
      submitted: paper.published.slice(0, 10),
      result: entry.result,
      caveat: entry.caveat,
      paperUrl: `https://arxiv.org/abs/${id}`,
      projectUrl: null,
    });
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
    coverage: `Coverage: arXiv cs.AI/LG/CL/CV/RO, submissions ${window.label} · ${papers.length} papers scanned · summaries from abstracts only.`,
    window: { from: window.from.toISOString(), to: window.to.toISOString(), label: window.label },
    scanned: papers.length,
    items,
    notable,
    labs: { checked: labs.checked, failed: labs.failed, posts, line: line + failedNote },
    model: [...models].join(" + "),
    generatedAt: generatedAt.toISOString(),
    rigor: { dropped, numbersChecked, linksChecked, notes },
  };
}
