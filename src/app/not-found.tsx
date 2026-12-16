import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "No such sheet",
  robots: { index: false, follow: true },
};

/**
 * Next's default 404 ("This page could not be found") is a tell that nobody
 * finished the site. This one is in the same voice as everything else.
 */
export default function NotFound() {
  return (
    <main className="sheet pt-28 pb-24">
      <div className="wide">
        <p className="label">Sheet 404 of 12</p>
        <h1 className="display d-act mt-1 text-act">
          There is no biscuit here.
        </h1>
      </div>

      <div className="mt-6">
        <p className="text-lede text-muted">
          Whatever was at this address has either been eaten or was never
          baked. Both are consistent with the literature.
        </p>

        <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/play"
            data-press
            className="label flex min-h-14 flex-1 items-center justify-center border border-tea bg-tea/10 px-6 !text-base !tracking-[0.08em] !text-tea transition-colors hover:bg-tea/20"
          >
            Dunk one instead →
          </Link>
          <Link
            href="/"
            data-press
            className="label flex min-h-14 flex-1 items-center justify-center border border-edge px-6 !text-base !tracking-[0.08em] !text-ink transition-colors hover:border-tea hover:bg-tea/10"
          >
            Back to the front page →
          </Link>
        </div>
      </div>

      <aside className="margin mt-8">
        If you followed a link here from somewhere, the dunk it pointed at may
        simply have been from a very old session. Nothing is deleted; the
        ledger keeps everything.
      </aside>
    </main>
  );
}
