"use client";

import { type ReactNode, useRef, useState } from "react";
import { play } from "@/lib/sound";
import { MOTION, gsap, useGSAP } from "@/lib/gsap";
import { Teacup } from "@/components/teacup";
import { DEFAULT_CUP } from "@/components/teacup";
import { buildCertificate, downloadCertificate } from "@/lib/certificate";
import { biscuitById } from "@/lib/washburn";

/**
 * The reveal.
 *
 * Two claims arrive about the same biscuit: a stranger's ruling, and the
 * Apparatus's own measurement. They are allowed to disagree, and when they do
 * the physics stands — so the stranger is told, in public, that they were
 * wrong.
 *
 * One timeline, because the order is the joke: drumroll, then the ruling,
 * then the physics, then the resolution. Nothing here is load-bearing on
 * motion, so reduced motion collapses it to an instant with everything
 * legible.
 */

type Props = {
  /** What the stranger said. */
  verdict: "survived" | "lost" | "unobserved";
  /** What the physics says, which is what actually happened. */
  predictedSurvival: boolean;
  biscuitId: string;
  tempC: number;
  seconds: number | null;
  depthMm: number | null;
  soakedMm: number;
  criticalMm: number;
  doctrine: string;
  witnessedBy: string | null;
  /**
   * The same stranger, as a <Who> with their record behind it.
   *
   * A node rather than the stats themselves: this is a client component and
   * Who is not, so the element is built on the server and handed down. The
   * dramatic sentences above keep the plain string -- a dotted underline
   * mid-sentence reads as a mistake, and the attribution line is where
   * somebody actually wonders who this person is.
   */
  judge?: ReactNode;
  narration: string | null;
  cupColor: string | null;
  cupText: string | null;
};

export function Reveal({
  verdict,
  predictedSurvival,
  biscuitId,
  tempC,
  seconds,
  depthMm,
  soakedMm,
  criticalMm,
  doctrine,
  witnessedBy,
  judge,
  narration,
  cupColor,
  cupText,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const cupSvg = useRef<SVGSVGElement>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const biscuit = biscuitById(biscuitId);
  const reviewerSaidHeld = verdict === "survived";
  const reviewerWasWrong = verdict !== "unobserved" && reviewerSaidHeld !== predictedSurvival;

  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const tl = gsap.timeline({ defaults: { ease: MOTION.arrive } });

      if (reduced) {
        tl.set("[data-beat]", { opacity: 1, filter: "blur(0px)", y: 0 });
        tl.set("[data-drum]", { opacity: 0 });
        // The verdict line ships as opacity-0 and was only ever turned on by
        // the drumroll timeline below, so reduced motion hid the one sentence
        // the whole page builds to -- permanently, not briefly.
        tl.set("[data-verdict-line]", { opacity: 1 });
        return;
      }

      tl.to("[data-drum] span", {
        opacity: 0.25,
        duration: 0.4,
        stagger: { each: 0.14, repeat: 7, yoyo: true },
      })
        .to("[data-beat='ruling']", { opacity: 1, filter: "blur(0px)", duration: 0.5 }, 1.5)
        .to("[data-beat='physics']", { opacity: 1, filter: "blur(0px)", duration: 0.5 }, 2.9)
        .to("[data-drum]", { opacity: 0, duration: 0.3 }, 4.1)
        .fromTo(
          "[data-beat='resolution']",
          { opacity: 0, y: 22 },
          { opacity: 1, y: 0, duration: 0.7, ease: "back.out(1.3)" },
          4.2
        )
        .fromTo("[data-verdict-line]", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 5.0)
        // On the beat the word lands, not before. Decoration only: the
        // verdict is in the heading either way, for anyone with sound off.
        .call(() => play(predictedSurvival ? "held" : "broke"), undefined, 4.2);
    },
    { scope: root }
  );

  const save = async () => {
    if (!cupSvg.current) return;
    setSaving(true);
    setSaveError(null);
    try {
      const url = await buildCertificate({
        svg: cupSvg.current,
        biscuitName: biscuit?.name ?? biscuitId,
        tempC,
        seconds,
        depthMm,
        survived: predictedSurvival,
        soakedMm,
        criticalMm,
        reviewerWasWrong,
      });
      downloadCertificate(url, `the-dunk-${biscuitId}-${predictedSurvival ? "held" : "broke"}.jpg`);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "The certificate would not print.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6" ref={root}>
      {/* The cup as they made it, with the biscuit as it ended up. */}
      <div
        data-beat="resolution"
        className="flex flex-col items-center opacity-0"
      >
        <Teacup
          svgRef={cupSvg}
          biscuit={biscuit ?? null}
          tempC={tempC}
          phase="locked"
          soak={Math.min(1, soakedMm / (criticalMm || 1))}
          broken={!predictedSurvival}
          cupColor={cupColor ?? DEFAULT_CUP}
          {...(cupText ? { cupText } : {})}
          className="w-full max-w-[300px]"
        />

        {/* No Lottie here. public/lottie/{held,lost}.json are both cups, and
            this moment already has a better one: the live cup carries their
            colour, their text, the real soak and the actually-broken biscuit.
            Full size the animation simply repeated it; shrunk to a badge it
            read as a stray glyph. A purpose-made asset that is not a cup
            would earn its place; these two do not. */}
        <h2
          className={`display mt-2 text-center text-act ${
            predictedSurvival ? "text-survived" : "text-lost"
          }`}
        >
          {predictedSurvival ? "It held." : "It broke."}
        </h2>

        <p data-verdict-line className="mt-3 max-w-md text-center text-sm opacity-0">
          {reviewerWasWrong ? (
            <span className="text-tea">
              And {witnessedBy ?? "a stranger"} said it{" "}
              {reviewerSaidHeld ? "held" : "broke"}. They were wrong.
            </span>
          ) : verdict === "unobserved" ? (
            <span className="text-muted">
              Nobody ever looked. The biscuit stayed in superposition until the
              wait ran out, and the Apparatus settled it alone.
            </span>
          ) : (
            <span className="text-muted">
              {witnessedBy ?? "A stranger"} called it correctly. This is rarer
              than it sounds.
            </span>
          )}
        </p>

        {narration ? (
          <blockquote className="display mt-6 max-w-md text-center text-lede italic text-ink">
            &ldquo;{narration}&rdquo;
          </blockquote>
        ) : null}

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="mt-7 border border-tea bg-tea/10 px-6 py-3 text-xs tracking-[0.2em] text-tea transition-colors hover:bg-tea/20 disabled:opacity-40"
        >
          {saving ? "PRINTING…" : "DOWNLOAD YOUR CERTIFICATE"}
        </button>
        {saveError ? <p className="mt-2 text-xs text-lost">{saveError}</p> : null}
      </div>

      {/* The two claims, side by side, for anyone who wants the detail. */}
      <div className="mt-10 flex items-center gap-3">
        <p className="label">
          {verdict === "unobserved" ? "nobody ever looked" : "how it was decided"}
        </p>
        <span data-drum className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-1 w-1 rounded-full bg-tea" />
          ))}
        </span>
      </div>

      <div className="mt-3 grid gap-px bg-line md:grid-cols-2">
        <div className="bg-void p-5">
          <p className="label">
            {witnessedBy ? <>{judge ?? witnessedBy} said</> : "the stranger said"}
          </p>
          <p
            data-beat="ruling"
            className={`display mt-2 text-3xl opacity-0 blur-md ${
              reviewerSaidHeld ? "text-survived" : "text-lost"
            }`}
          >
            {verdict === "unobserved" ? "No ruling" : reviewerSaidHeld ? "It held" : "It broke"}
          </p>
        </div>

        <div className="bg-void p-5">
          <p className="label">the apparatus measured</p>
          <div data-beat="physics" className="opacity-0 blur-md">
            <p
              className={`display mt-2 text-3xl ${
                predictedSurvival ? "text-survived" : "text-lost"
              }`}
            >
              {predictedSurvival ? "It held" : "It broke"}
            </p>
            <p className="mt-2 text-xs text-muted">
              {soakedMm.toFixed(1)} mm soaked against a {criticalMm.toFixed(1)} mm limit ·{" "}
              {doctrine}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
