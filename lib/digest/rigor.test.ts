import { test } from "node:test";
import assert from "node:assert/strict";
import { checkEvidence, checkFields, genericLimits, LIMITS, linksIn, tidyNumbers, unitProblems, unsupportedNumbers } from "./rigor";
import { listingWindow, torontoToUtc } from "./time";

const abstract = "We reach 70.0% mean success versus 52.4% for open models across 35 services and 809 tools. Code: https://example.org/proj.";

test("numbers must come from the abstract", () => {
  assert.deepEqual(unsupportedNumbers("70.0% vs 52.4%", abstract), []);
  assert.deepEqual(unsupportedNumbers("70% success", abstract), []); // 70 == 70.0, same value
  assert.deepEqual(unsupportedNumbers("71.2% success", abstract), ["71.2"]);
  assert.deepEqual(unsupportedNumbers("1,000 tools", "1000 tools"), []);
});

test("field checks enforce limits, hype and links", () => {
  assert.equal(checkFields({ headline: "Agents rarely ask users" }, LIMITS, abstract).ok, true);
  assert.equal(checkFields({ headline: "A groundbreaking agent result" }, LIMITS, abstract).ok, false);
  assert.equal(checkFields({ why: "Exposes a major flaw" }, LIMITS, abstract).ok, false);
  assert.equal(checkFields({ why: "See https://x.y" }, LIMITS, abstract).ok, false);
  assert.equal(checkFields({ keyResult: "State-of-the-art at 70.0%" }, LIMITS, abstract).ok, false);
  assert.equal(checkFields({ headline: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen" }, LIMITS, abstract).ok, false);
});

test("evidence labels", () => {
  assert.equal(checkEvidence("established", abstract).status, "promising");
  assert.equal(checkEvidence("established", "We prove a theorem").status, "promising");
  assert.equal(checkEvidence("bogus", abstract).status, "unassessed");
});

test("links only from the paper text", () => {
  assert.deepEqual(linksIn(abstract), ["https://example.org/proj"]);
});

test("listing windows follow the 2 PM ET arXiv cutoff", () => {
  const monday = listingWindow("2026-11-30");
  assert.equal(monday.from.toISOString(), "2026-11-26T19:00:00.000Z");
  assert.equal(monday.to.toISOString(), "2026-11-27T19:00:00.000Z");
  const tuesday = listingWindow("2026-12-01");
  assert.equal(tuesday.from.toISOString(), "2026-11-27T19:00:00.000Z");
  assert.equal(tuesday.to.toISOString(), "2026-11-30T19:00:00.000Z");
  assert.equal(torontoToUtc("2026-07-15", 14).toISOString(), "2026-07-15T18:00:00.000Z");
});

test("catch-up window takes in the previous listing when that digest is missing", () => {
  const monday = listingWindow("2026-11-30", true);
  assert.equal(monday.from.toISOString(), "2026-11-25T19:00:00.000Z");
  assert.equal(monday.to.toISOString(), "2026-11-27T19:00:00.000Z");
});

test("soft-hype words are flagged as fixable", () => {
  for (const word of ["drastically", "critical", "crucial", "significantly", "pivotal"]) {
    const check = checkFields({ why: `A ${word} gain` }, LIMITS, abstract);
    assert.equal(check.ok, false, word);
    assert.equal(check.fixable, true, word);
  }
  // Allowed when the abstract itself uses the word (e.g. a technical "critical point").
  assert.equal(checkFields({ why: "Finds the critical batch size" }, LIMITS, "We find the critical batch size").ok, true);
});

test("word-limit failures are fixable, not fatal", () => {
  const long = checkFields({ headline: "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen" }, LIMITS, abstract);
  assert.equal(long.ok, false);
  assert.equal(long.fixable, true);
});

test("units and ranges are preserved", () => {
  assert.deepEqual(unitProblems("45 faster, 84 accuracy", "a 45× speedup and 84% accuracy"), ["45 (needs ×)", "84 (needs %)"]);
  assert.deepEqual(unitProblems("45x faster at 84%", "a 45× speedup and 84% accuracy"), []);
  assert.deepEqual(unitProblems("3–30% gains", "gains of 3-30%"), []);
  assert.equal(checkFields({ keyResult: "over 94-98% success" }, LIMITS, "94-98% success").ok, false);
  assert.equal(checkFields({ keyResult: "94–98% success" }, LIMITS, "94-98% success").ok, true);
  assert.equal(tidyNumbers("Qwen2.5-7B: 3-30% and 45x; GPT-4"), "Qwen2.5-7B: 3–30% and 45×; GPT-4");
});

test("limits must name the stated scope", () => {
  assert.equal(genericLimits("Tested only on specific tasks and models."), true);
  assert.equal(genericLimits("Only LIBERO and 2 real-arm tasks; simulation-heavy."), false);
  assert.equal(genericLimits("Simulation only; no real-robot trials."), false);
});

test("multiples stated in words are accepted", () => {
  assert.deepEqual(unitProblems("7.1× and 8.1× faster", "runs 7.1 and 8.1 times faster than the baseline"), []);
  assert.deepEqual(unitProblems("a 3× gain", "a 3-fold gain"), []);
  assert.deepEqual(unitProblems("3.44–5.98 speedup", "speedups of 3.44-5.98x"), ["3.44 (needs ×)", "5.98 (needs ×)"]);
});

test("LaTeX multipliers in abstracts count as ×", () => {
  assert.deepEqual(unitProblems("up to 7.1× faster", "run up to $7.1\\times$ faster"), []);
  assert.deepEqual(unitProblems("84% less memory", "cuts memory by 84\\%"), []);
});

test("LaTeX double-hyphen ranges", () => {
  assert.equal(tidyNumbers("from 0--0.2% to 40--98%"), "from 0–0.2% to 40–98%");
  assert.deepEqual(unitProblems("0–0.2% to 40–98%", "from 0--0.2\\% after SFT to 40--98\\% after RL"), []);
});
