import { REPO_SLUG, REPO_URL } from "@/lib/site";

/**
 * The source, from every page.
 *
 * Two parts on purpose. The link is static and renders with the header, so
 * it is never late and never moves. The count is a separate async component
 * behind its own Suspense boundary, because it costs a request to github.com
 * and nothing on this site should wait on github.com to paint.
 */
export function GitHubLink({ count }: { count?: React.ReactNode }) {
  return (
    <a
      href={REPO_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={`Source code on GitHub: ${REPO_SLUG}`}
      className="group flex items-center gap-2 border border-edge py-1.5 pl-2.5 pr-2 text-muted transition-colors hover:border-tea hover:text-tea"
    >
      <svg
        viewBox="0 0 16 16"
        width="14"
        height="14"
        aria-hidden="true"
        className="shrink-0 fill-current"
      >
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.42 7.42 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
      </svg>
      {count}
    </a>
  );
}

/**
 * How many people starred it.
 *
 * Cached for an hour: unauthenticated GitHub allows 60 requests an hour per
 * address, and a serverless deployment shares its addresses with every other
 * tenant on it, so an uncached call here would be rate-limited by strangers.
 *
 * Returns nothing at all on failure rather than a zero. A star count that
 * reads 0 because a fetch timed out is worse than no star count, because the
 * reader cannot tell the difference and one of the two is a lie.
 */
export async function StarCount() {
  let stars: number | null = null;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO_SLUG}`, {
      headers: {
        Accept: "application/vnd.github+json",
        // GitHub rejects a request with no User-Agent. It gets the project's
        // name and nothing else -- no address, no account, nothing of the
        // visitor's. This call carries no personal data in either direction.
        "User-Agent": "the-dunk",
      },
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const body: unknown = await res.json();
      const n = (body as { stargazers_count?: unknown }).stargazers_count;
      if (typeof n === "number" && Number.isFinite(n)) stars = n;
    }
  } catch {
    // Offline, rate-limited, or GitHub is having a day. The link still works.
  }

  if (stars === null) return null;

  return (
    <span className="flex items-center gap-1 border-l border-edge pl-2 tabular-nums">
      <svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" className="fill-current">
        <path d="M8 .25l2.3 4.67 5.15.75-3.73 3.63.88 5.13L8 12.01l-4.6 2.42.88-5.13L.55 5.67l5.15-.75L8 .25Z" />
      </svg>
      <span className="sr-only">Stars: </span>
      {stars.toLocaleString("en-GB")}
    </span>
  );
}
