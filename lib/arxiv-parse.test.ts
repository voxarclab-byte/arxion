import assert from "node:assert/strict";
import test from "node:test";
import { parseAtom, parseArxivId } from "./arxiv-parse";
import { buildSearchQuery } from "./query";

const FIXTURE = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom" xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/">
  <opensearch:totalResults>2</opensearch:totalResults>
  <updated>2026-11-29T00:00:00Z</updated>
  <entry>
    <id>http://arxiv.org/abs/2611.00001v2</id>
    <title>Example  paper
      about agents</title>
    <summary>We propose an example. It is not a real result.</summary>
    <published>2026-11-20T00:00:00Z</published>
    <updated>2026-11-21T00:00:00Z</updated>
    <author><name>Ada Example</name></author>
    <author><name>Lin Example</name></author>
    <link href="https://arxiv.org/abs/2611.00001v2" rel="alternate" type="text/html"/>
    <link href="https://arxiv.org/pdf/2611.00001v2" rel="related" type="application/pdf" title="pdf"/>
    <category term="cs.AI" scheme="http://arxiv.org/schemas/atom"/>
    <category term="cs.LG" scheme="http://arxiv.org/schemas/atom"/>
    <arxiv:primary_category term="cs.AI"/>
    <arxiv:comment>Example comment only.</arxiv:comment>
  </entry>
  <entry>
    <id>http://arxiv.org/api/errors</id>
    <title>Error</title>
    <summary>incorrect id format</summary>
  </entry>
</feed>`;

test("parses a real-shaped atom entry and drops error entries", () => {
  const parsed = parseAtom(FIXTURE);
  assert.equal(parsed.total, 2);
  assert.equal(parsed.papers.length, 1);
  const paper = parsed.papers[0];
  assert.equal(paper.id, "2611.00001");
  assert.equal(paper.version, "v2");
  assert.equal(paper.title, "Example paper about agents");
  assert.deepEqual(paper.authors, ["Ada Example", "Lin Example"]);
  assert.equal(paper.primaryCategory, "cs.AI");
  assert.equal(paper.comment, "Example comment only.");
  assert.equal(paper.absUrl, "https://arxiv.org/abs/2611.00001");
});

test("ids keep the version separate", () => {
  assert.deepEqual(parseArxivId("http://arxiv.org/abs/2611.34938v1"), {
    id: "2611.34938",
    version: "v1",
  });
});

test("search query stays inside the tracked categories", () => {
  const query = buildSearchQuery({ q: "world models?" });
  assert.match(query, /cat:cs\.AI/);
  assert.match(query, /cat:stat\.ML/);
  assert.match(query, /all:world AND all:models/);
  assert.doesNotMatch(query, /[?]/);
});
