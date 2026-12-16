"use client";

import { useEffect, useState } from "react";
import { Lottie } from "lottie-react";
import { AnimatePresence, motion } from "motion/react";

/**
 * The reveal.
 *
 * Two claims arrive about the same biscuit: a stranger's ruling, and the
 * Apparatus's own prediction. They are allowed to disagree, and when they do
 * the physics stands — so the stranger is told, publicly, that they were wrong.
 *
 * Staged on timers rather than CSS delays because the order is the joke: the
 * ruling first, the physics second, the resolution last.
 */

type Props = {
  /** What the stranger said. */
  verdict: "survived" | "lost" | "unobserved";
  /** What the physics says, which is what actually happened. */
  predictedSurvival: boolean;
  soakedMm: number;
  criticalMm: number;
  doctrine: string;
  witnessedBy: string | null;
  narration: string | null;
};

const BEATS = [0, 1700, 3100, 4500];

export function Reveal({
  verdict,
  predictedSurvival,
  soakedMm,
  criticalMm,
  doctrine,
  witnessedBy,
  narration,
}: Props) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timers = BEATS.slice(1).map((ms, i) =>
      setTimeout(() => setStage(i + 1), ms)
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  const reviewerSaidHeld = verdict === "survived";
  const reviewerWasWrong =
    verdict !== "unobserved" && reviewerSaidHeld !== predictedSurvival;

  return (
    <div className="mt-8">
      {/* Beat 0 — the drumroll. */}
      <div className="flex items-center gap-3">
        <p className="label">
          {verdict === "unobserved" ? "nobody ever looked" : "a stranger has ruled"}
        </p>
        {stage < 3 ? (
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="block h-1 w-1 rounded-full bg-tea"
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 0.7, delay: i * 0.18, repeat: Infinity }}
              />
            ))}
          </span>
        ) : null}
      </div>

      <div className="mt-4 grid gap-px bg-line md:grid-cols-2">
        {/* Beat 1 — the ruling. */}
        <Card show={stage >= 1} label={witnessedBy ? `${witnessedBy} ruled` : "the reviewer ruled"}>
          <span className={reviewerSaidHeld ? "text-survived" : "text-lost"}>
            {verdict === "unobserved"
              ? "NO RULING"
              : reviewerSaidHeld
                ? "IT HELD"
                : "IT BROKE"}
          </span>
        </Card>

        {/* Beat 2 — the physics, numbers finally shown. */}
        <Card show={stage >= 2} label="the apparatus measured">
          <span className={predictedSurvival ? "text-survived" : "text-lost"}>
            {predictedSurvival ? "IT HELD" : "IT BROKE"}
          </span>
          <span className="mt-2 block text-xs text-muted">
            {soakedMm.toFixed(1)} mm soaked against a {criticalMm.toFixed(1)} mm limit ·{" "}
            {doctrine}
          </span>
        </Card>
      </div>

      {/* Beat 3 — the resolution. */}
      <AnimatePresence>
        {stage >= 3 ? (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 140, damping: 18 }}
            className="panel mt-px flex flex-col items-center p-6 text-center"
          >
            <Figure survived={predictedSurvival} />

            <h2
              className={`mt-2 text-xl tracking-[0.18em] ${
                predictedSurvival ? "text-survived" : "text-lost"
              }`}
            >
              {predictedSurvival ? "STRUCTURAL INTEGRITY MAINTAINED" : "LOST AT SEA"}
            </h2>

            {reviewerWasWrong ? (
              <motion.p
                className="mt-3 text-sm text-tea"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                THE REVIEWER WAS WRONG. {witnessedBy ?? "A stranger"} said it{" "}
                {reviewerSaidHeld ? "held" : "broke"}. It did not.
              </motion.p>
            ) : verdict === "unobserved" ? (
              <p className="mt-3 text-sm text-muted">
                No stranger ever looked. The biscuit remained in superposition for
                forty-eight hours, and the Apparatus settled it alone.
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted">
                The stranger and the physics agree. This is rarer than it sounds.
              </p>
            )}

            {narration ? (
              <blockquote className="mt-5 max-w-md text-sm italic text-ink">
                &ldquo;{narration}&rdquo;
                <span className="label not-italic"> — the kettle</span>
              </blockquote>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Card({
  show,
  label,
  children,
}: {
  show: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-void p-5">
      <p className="label">{label}</p>
      <motion.p
        className="mt-2 text-lg tracking-[0.12em]"
        initial={false}
        animate={show ? { opacity: 1, filter: "blur(0px)" } : { opacity: 0, filter: "blur(8px)" }}
        transition={{ duration: 0.45 }}
      >
        {show ? children : "— — —"}
      </motion.p>
    </div>
  );
}

/**
 * The Lottie, fetched rather than passed a URL, so a missing file degrades to
 * the SVG below instead of rendering an error box. Generated with the Lottie
 * Creator MCP; see public/lottie/.
 */
function Figure({ survived }: { survived: boolean }) {
  const [data, setData] = useState<object | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/lottie/${survived ? "held" : "lost"}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("absent"))))
      .then((j) => live && setData(j))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [survived]);

  if (data) {
    return <Lottie src={data} autoplay loop={false} className="h-48 w-48" />;
  }

  // ponytail: fallback, not placeholder art. A cup with a biscuit in it, or
  // one still above the rim, is enough to read at a glance.
  return (
    <div className="flex h-48 w-48 items-center justify-center">
      <motion.span
        className={`text-6xl ${failed ? "" : "opacity-0"}`}
        initial={{ scale: 0.6, rotate: survived ? -12 : 12 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 200, damping: 12 }}
      >
        {survived ? "🫖" : "🥣"}
      </motion.span>
    </div>
  );
}
