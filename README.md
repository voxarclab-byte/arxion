# Arxion

Arxion is a product of Polarify Consulting Inc., a company in Canada. Ram K. Raman is the chief executive officer.

Arxion is a research reader for new AI papers. It answers “what happened in AI today?” from the live arXiv feed, in plain language, with the original paper always attached.

It does not invent papers, scores, or talent news. If a judgment has not been made, the label is **Not assessed**.

## What it does

- Live feed from the public arXiv API for `cs.AI`, `cs.LG`, `cs.CL`, `cs.CV`, `cs.RO`, and `stat.ML`, plus `cs.CY` when you turn it on. Filter by field, date, keyword, and author.
- Daily digest and weekly overview in a fixed shape: summary, why it matters, limitations, evidence, source.
- Paper page with the authors’ abstract, a glossary, an abstract checklist, and one-tap links to the abstract and PDF.
- Expert mode: full abstract, categories, version history when arXiv’s page can be parsed, affiliations from OpenAlex, citation counts from Semantic Scholar or OpenAlex, BibTeX, GitHub links found in the text, and searches (not confirmed pages) for Papers with Code and OpenReview.
- Compare up to three papers side by side.
- Alerts for a keyword, author, or category, checked when you open Today or Papers.
- Trend radar from arXiv submission counts and phrase shares in a sample. A rise is attention, not proof.
- Claim tracker that searches abstracts and highlights sentences about replication, conflict, or a gain.
- Open-problem map: editorial frames, with live arXiv matches under each one.
- Labs and people from OpenAlex. Hiring news is not included.
- Ask Arxion: retrieval from arXiv. A written answer is produced only when a model key is set, only from the retrieved abstracts, and only if every citation is one of those papers. Otherwise it refuses.
- Interests, bookmarks, and alerts stay on the device. There is no account.
- Installable PWA (manifest, icons, service worker, offline shell) and Capacitor projects for iOS and Android.

## Run locally

```bash
npm install
npm run dev
```

The app is at [http://127.0.0.1:4317](http://127.0.0.1:4317).

```bash
npm test
npm run lint
npm run build
npm start
```

## Environment

Copy `.env.example` to `.env.local`. Every variable is optional. With none set, Arxion shows arXiv abstracts and does not call a model.

| Variable | Purpose |
| --- | --- |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway key. Preferred when you want plain-language readings and grounded answers. |
| `AI_GATEWAY_BASE_URL` | Defaults to `https://ai-gateway.vercel.sh/v1`. |
| `OPENAI_API_KEY` | Used when the gateway key is absent. Any OpenAI-compatible API. |
| `OPENAI_BASE_URL` | Defaults to `https://api.openai.com/v1`. |
| `ARXION_MODEL` | Gateway example: `openai/gpt-4o-mini`. Direct OpenAI example: `gpt-4o-mini`. |
| `OPENALEX_API_KEY` | Optional. Raises the OpenAlex budget for lab and author lookups. |
| `OPENALEX_MAILTO` | Optional polite-pool contact if you have no OpenAlex key. |
| `S2_API_KEY` | Optional Semantic Scholar key for higher rate limits. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Shown on the privacy page. Set this before store submission. |
| `ARXION_CACHE_DIR` | Disk cache directory. Defaults to `.data/cache`. |
| `CAPACITOR_SERVER_URL` | Production origin loaded by the iOS and Android shells. |

Readings are labeled **AI-generated** and link back to the paper. The model is instructed to use only the abstract. If the reply is unusable, Arxion shows the abstract instead.

## Deploy on Vercel

1. Push the repository and import it in Vercel. Framework preset: Next.js.
2. Add the environment variables you want. Leave the AI keys empty to ship the abstract-only mode.
3. Deploy. `npm run build` is the production build.

No database is required.

## Phone

The site is a PWA: `app/manifest.ts`, icons in `public/icons`, and `public/sw.js`. On a Pixel 9a, open the site in Chrome and use Install app. Saved papers are stored in IndexedDB and remain readable offline after the shell has been cached.

iOS and Android projects live in `ios/` and `android/`. Bundle id: `io.arxion.app`. Keep that id. The store seller is Polarify Consulting Inc.; the bundle id does not have to match the company name. See `STORE_SUBMISSION.md`.

```bash
CAPACITOR_SERVER_URL=https://your-domain.example npx cap sync
```

Without that URL, the native shell shows a fallback page and does not pretend to be the full reader.

## Honest limits

- Evidence labels are **Not assessed** unless a configured model writes a reading. That reading is not peer review.
- Trend bars count papers and phrases. They do not measure truth or importance.
- The claim tracker matches phrases in abstracts. It does not verify replications.
- Open problems are Arxion’s map. The papers underneath are search results.
- Lab lists are whatever OpenAlex attributes to an institution.
- Talent moves, chip announcements, and policy news are not wired up, because those need a primary source Arxion does not have.
- Citation context and leaderboard scores are not invented. A score appears only as part of a sentence the authors wrote.

## Stack

Next.js, React, TypeScript, Tailwind CSS, Capacitor. Data from the public arXiv, OpenAlex, and Semantic Scholar APIs.
