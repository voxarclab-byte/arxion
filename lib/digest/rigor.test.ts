import { test } from "node:test";
import assert from "node:assert/strict";
import { checkEvidence, checkFields, LIMITS, linksIn, unsupportedNumbers } from "./rigor";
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
