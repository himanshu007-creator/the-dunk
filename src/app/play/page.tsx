import type { Metadata } from "next";
import Link from "next/link";
import { DunkStage } from "@/components/dunk-stage";
import { Introduce } from "./introduce";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Dunk a biscuit",
  description:
    "Stop the swinging hand where you dare, then pull the biscuit out before it falls in. The tea's temperature is yours to read off the steam.",
  alternates: { canonical: `${SITE_URL}/play` },
};

export default function Play() {
  return (
    <main className="flex min-h-dvh flex-col items-center px-5 pb-16 pt-16">
      <h1 className="display text-sub">Go on then.</h1>
      <p className="mt-1 max-w-sm text-center text-sm text-muted">
        Tap to send it in. Tap again to pull it out.
      </p>

      <div className="mt-4 w-full max-w-sm">
        <Introduce>
          <DunkStage />
        </Introduce>
      </div>

      <Link
        href="/witness"
        className="underline-draw mt-8 inline-flex min-h-11 items-center text-sm text-muted hover:text-tea"
      >
        Or rule on somebody else&apos;s dunk →
      </Link>
    </main>
  );
}
