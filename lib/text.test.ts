import assert from "node:assert/strict";
import test from "node:test";
import { abstractChecks, auditAnswer, authorClaims, firstSentence, keywordsFromQuestion } from "./text";

test("keywords drop question words and keep the topic", () => {
  assert.equal(
    keywordsFromQuestion("What are researchers trying with agents this week?"),
    "trying agents",
  );
});

test("first sentence stays with the authors", () => {
  assert.equal(firstSentence("We prove a bound. A second sentence follows."), "We prove a bound.");
});

test("author claims are quotes, not invented findings", () => {
  const claims = authorClaims("We prove that tokenisation is hard. Background is long.");
  assert.equal(claims.length, 1);
  assert.match(claims[0], /We prove/);
});

test("abstract checks only look at the given text", () => {
  const checks = abstractChecks({
    title: "A small study",
    abstract: "We train a model. Code is at https://github.com/example/repo.",
  });
  assert.equal(checks.find((check) => check.id === "code")?.met, true);
  assert.equal(checks.find((check) => check.id === "bench")?.met, false);
});

test("answers that cite an unknown paper are rejected", () => {
  const allowed = new Set(["2611.34938"]);
  assert.equal(auditAnswer("The abstract states a bound [2611.34938].", allowed).ok, true);
  assert.equal(auditAnswer("A made-up paper says otherwise [9999.00001].", allowed).ok, false);
  assert.equal(auditAnswer("No citation here.", allowed).ok, false);
});
