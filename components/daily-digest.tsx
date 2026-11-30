import Link from "next/link";
import type { DailyDigest } from "@/lib/digest/types";
import { EvidenceBadge } from "./ui";

function Links({ paper, project }: { paper: string; project: string | null }) {
  return (
    <span className="whitespace-nowrap">
      <a href={paper} target="_blank" rel="noreferrer">arXiv</a>
      {project ? (
        <>
          {" · "}
          <a href={project} target="_blank" rel="noreferrer">project</a>
        </>
      ) : null}
    </span>
  );
}

function shortDay(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function DailyDigestView({ digest, latest, notice }: { digest: DailyDigest; latest?: boolean; notice?: string | null }) {
  return (
    <article className="space-y-8">
      <header className="rise">
        <p className="kicker">{latest ? "Daily digest · latest" : "Daily digest · archive"}</p>
        <h1 className="font-serif text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{digest.header}</h1>
        <p className="mt-3 text-sm text-soft">{digest.coverage}</p>
        {notice ? <p className="mt-2 text-sm font-semibold text-[var(--early)]">{notice}</p> : null}
      </header>

      <section aria-labelledby="dd-top">
        <h2 id="dd-top" className="sr-only">Top papers</h2>
        <div className="dd-wrap">
          <table className="dd-table dd-cards">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Finding</th>
                <th scope="col">Key result</th>
                <th scope="col">Evidence</th>
                <th scope="col">Link</th>
              </tr>
            </thead>
            <tbody>
              {digest.items.map((item) => (
                <tr key={item.id}>
                  <td className="dd-n"><a href={`#dd-${item.n}`} aria-label={`Details for item ${item.n}`}>{item.n}</a></td>
                  <td data-label="Finding" className="font-semibold text-ink"><span className="dd-mnum">{item.n} · </span>{item.headline}</td>
                  <td data-label="Key result" className="text-soft">{item.keyResult}</td>
                  <td data-label="Evidence"><EvidenceBadge status={item.evidence} /></td>
                  <td data-label="Link"><Links paper={item.paperUrl} project={item.projectUrl} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="dd-details" className="space-y-5">
        <h2 id="dd-details" className="section-title">Details</h2>
        {digest.items.map((item) => (
          <div key={item.id} id={`dd-${item.n}`} className="scroll-mt-24">
            <h3 className="text-base font-bold text-ink">
              {item.n} · {item.title}
            </h3>
            <p className="mb-2 text-sm text-muted">
              {item.authorsShort} · submitted {shortDay(item.submitted)} · <Links paper={item.paperUrl} project={item.projectUrl} />
            </p>
            <div className="dd-wrap">
              <table className="dd-table dd-kv">
                <tbody>
                  <tr><td className="dd-label">Method</td><td>{item.method}</td></tr>
                  <tr><td className="dd-label">Why it matters</td><td>{item.why}</td></tr>
                  <tr><td className="dd-label">Limits</td><td>{item.limits}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>

      {digest.notable.length ? (
        <section aria-labelledby="dd-notable">
          <h2 id="dd-notable" className="section-title mb-3">Notable mentions</h2>
          <div className="dd-wrap">
            <table className="dd-table dd-cards">
              <thead>
                <tr>
                  <th scope="col">Paper</th>
                  <th scope="col">Result</th>
                  <th scope="col">Caveat</th>
                </tr>
              </thead>
              <tbody>
                {digest.notable.map((row) => (
                  <tr key={row.id}>
                    <td data-label="Paper">
                      <a href={row.paperUrl} target="_blank" rel="noreferrer">{row.title}</a>
                      <span className="block text-xs text-muted">{row.authorsShort}</span>
                      {row.projectUrl ? <a href={row.projectUrl} target="_blank" rel="noreferrer" className="text-xs">project</a> : null}
                    </td>
                    <td data-label="Result">{row.result}</td>
                    <td data-label="Caveat" className="text-soft">{row.caveat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="dd-labs">
        <h2 id="dd-labs" className="sr-only">Lab blogs</h2>
        {digest.labs.posts.length ? (
          <div className="dd-wrap mb-3">
            <table className="dd-table dd-cards">
              <thead>
                <tr>
                  <th scope="col">Lab</th>
                  <th scope="col">Post</th>
                  <th scope="col">Date</th>
                </tr>
              </thead>
              <tbody>
                {digest.labs.posts.map((post) => (
                  <tr key={post.url}>
                    <td data-label="Lab">{post.lab}</td>
                    <td data-label="Post"><a href={post.url} target="_blank" rel="noreferrer">{post.title}</a></td>
                    <td data-label="Date">{shortDay(post.published)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p className="text-sm text-soft">{digest.labs.line}</p>
      </section>

      <footer className="surface-quiet space-y-1 px-4 py-3 text-xs text-muted">
        <p>
          Written by an AI model ({digest.model}) from arXiv abstracts, then checked by Arxion: every number appears in the paper’s abstract,
          authors and links come from arXiv, project links come from the paper itself, and items that fail are dropped. Read the paper before relying on a claim.
        </p>
        <p>
          <Link href="/digest/archive" className="font-bold text-link underline underline-offset-4">Past digests</Link>
          {" · "}
          <Link href="/evidence" className="font-bold text-link underline underline-offset-4">What the evidence labels mean</Link>
        </p>
      </footer>
    </article>
  );
}
