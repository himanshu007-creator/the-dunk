"use client";

import { useRef } from "react";
import { MOTION, ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";

/**
 * The story page's moving parts.
 *
 * Three rules hold the whole file together, and each is a bug if broken:
 *
 * 1. Every fact exists in the DOM before any animation runs. If a sentence
 *    only exists inside a timeline it is invisible to reduced motion, to a
 *    screen reader and to a search crawler. Animation changes how a fact
 *    arrives, never whether it is there.
 * 2. The equation renders once in its final layout and never reflows. Only
 *    colour and transform are animated, so a term lighting up cannot nudge
 *    the symbols around it.
 * 3. Mobile DELETES the pinned scenes rather than shrinking them. A pinned,
 *    scrubbed section on a phone fights the browser's own scroll and the
 *    address-bar resize; the same four steps read fine stacked.
 */

/** A plain reveal on enter. No pin, no scrub, no surprises. */
export function Scene({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const items = gsap.utils.toArray<HTMLElement>("[data-rise]", root.current);
      if (!items.length) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      gsap.from(items, {
        autoAlpha: 0,
        y: 14,
        duration: MOTION.element,
        ease: MOTION.arrive,
        stagger: 0.08,
        scrollTrigger: { trigger: root.current, start: "top 80%", once: true },
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} id={id} className={className}>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */

/** The four quantities, drawn where they physically act. */
function PoreFigure() {
  return (
    <svg
      viewBox="72 8 156 214"
      className="h-auto w-full"
      role="img"
      aria-label="A single pore in the crumb: two walls a distance D apart, tea risen partway up with a curved meniscus meeting each wall at contact angle theta."
    >
      <defs>
        <linearGradient id="pore-tea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--art-tea-light)" />
          <stop offset="100%" stopColor="var(--art-tea)" />
        </linearGradient>
      </defs>

      {/* The crumb either side of one pore. */}
      <rect x="40" y="16" width="70" height="198" fill="var(--art-pore)" />
      <rect x="190" y="16" width="70" height="198" fill="var(--art-pore)" />

      {/* Tea, and the meniscus that is pulling it up. */}
      <path
        data-part="liquid"
        d="M110 118 Q150 138 190 118 L190 214 L110 214 Z"
        fill="url(#pore-tea)"
      />
      <path
        data-part="meniscus"
        d="M110 118 Q150 138 190 118"
        fill="none"
        stroke="var(--color-tea-bright)"
        strokeWidth="2.5"
      />

      {/* gamma — the surface pulling itself in, at the meniscus. */}
      <g data-part="gamma" opacity="0.35">
        <path d="M118 121 l-9 -7" stroke="var(--color-tea-bright)" strokeWidth="2" fill="none" />
        <path d="M182 121 l9 -7" stroke="var(--color-tea-bright)" strokeWidth="2" fill="none" />
        <circle cx="109" cy="114" r="2.5" fill="var(--color-tea-bright)" />
        <circle cx="191" cy="114" r="2.5" fill="var(--color-tea-bright)" />
      </g>

      {/* D — the gap itself. */}
      <g data-part="D" opacity="0.35">
        <path d="M110 56 H190" stroke="var(--color-steam)" strokeWidth="1.5" />
        <path d="M110 51 v10 M190 51 v10" stroke="var(--color-steam)" strokeWidth="1.5" />
      </g>

      {/* theta — where the liquid meets the wall. */}
      <g data-part="theta" opacity="0.35">
        <path
          d="M110 156 A 38 38 0 0 0 133 127"
          fill="none"
          stroke="var(--color-survived)"
          strokeWidth="2"
        />
        <path d="M110 118 v42" stroke="var(--color-survived)" strokeWidth="1.4" strokeDasharray="3 3" />
      </g>

      {/* eta — the liquid resisting being dragged up. */}
      <g data-part="eta" opacity="0.35">
        <path d="M122 176 H178 M126 190 H174 M130 204 H170" stroke="var(--art-crumb-dark)" strokeWidth="1.5" />
      </g>

      {/* Walls last, so nothing overlaps them. */}
      <path d="M110 16 V214 M190 16 V214" stroke="var(--art-ink)" strokeWidth="2" />
    </svg>
  );
}

/** Where each label sits, as a percentage of the figure. Beside the thing. */
const LABELS = [
  // The drawing occupies the middle 54%; these sit in the gutters either
  // side, each one level with the thing it names. That adjacency is the
  // single best-measured choice on this page.
  { key: "D", side: "right", top: "16%", sym: "D", name: "pore diameter", note: "1.8 – 4.5 µm, set by the biscuit" },
  { key: "gamma", side: "right", top: "46%", sym: "γ", name: "surface tension", note: "the pull doing the lifting" },
  { key: "theta", side: "left", top: "50%", sym: "θ", name: "contact angle", note: "tea wets crumb, so cos θ is near 1" },
  { key: "eta", side: "left", top: "78%", sym: "η", name: "viscosity", note: "1.00 → 0.28 mPa·s as it heats" },
] as const;

/**
 * Scene 4 — the equation assembles, one term at a time.
 *
 * Pinned on a desktop so the figure stays still while the terms light up,
 * which is the entire point: the label for γ appears BESIDE the meniscus, not
 * in a legend underneath. That one choice is the best-measured thing in this
 * file — Mayer's spatial contiguity effect, positive in nine of nine tests.
 */
export function EquationScene() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // Read the live token rather than hardcoding the amber. GSAP cannot
      // interpolate a var() string — it would snap — so resolve it once
      // here and let the tween run on a real colour.
      const lit =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--color-tea-bright")
          .trim() || "#8a5a18";

      const light = (key: string) =>
        gsap
          .timeline()
          .to(`[data-part="${key}"]`, { opacity: 1, duration: 0.2 }, 0)
          .to(`[data-term="${key}"]`, { color: lit, scale: 1.12, duration: 0.2 }, 0)
          .to(`[data-label="${key}"]`, { autoAlpha: 1, y: 0, duration: 0.25 }, 0);

      const dim = (key: string) =>
        gsap
          .timeline()
          .to(`[data-part="${key}"]`, { opacity: 0.35, duration: 0.2 }, 0)
          .to(`[data-term="${key}"]`, { color: "", scale: 1, duration: 0.2 }, 0)
          .to(`[data-label="${key}"]`, { autoAlpha: 0, y: 6, duration: 0.2 }, 0);

      // Desktop: pin, and walk the four terms as the reader scrolls.
      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        // Both hidden to start. Setting only the labels left the solved form
        // visible before the pin had played, which gave away the payoff.
        gsap.set("[data-label]", { autoAlpha: 0, y: 6 });
        gsap.set("[data-solve]", { autoAlpha: 0, y: 10 });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            // Pixels, not vh: on a phone-sized viewport vh changes when the
            // address bar hides and the pin distance changes underneath you.
            // 1100, not 2000: four terms at 500px each is scroll-jacking by
            // length. The usability work is consistent that a pinned section
            // is tolerable only when it is SHORT and delivers something, and
            // 275px a term still reads comfortably.
            end: "+=1100",
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
          },
        });

        LABELS.forEach(({ key }, i) => {
          tl.add(light(key), i * 1.2);
          if (i < LABELS.length - 1) tl.add(dim(key), i * 1.2 + 1);
        });

        // The scene ends with the figure fully annotated, not with three
        // labels left hidden. Partly because it is the better final image,
        // and partly because autoAlpha 0 means visibility: hidden, which
        // takes a label out of the accessibility tree entirely -- a fact that
        // only exists mid-timeline is a fact some readers never get.
        const END = LABELS.length * 1.2;
        tl.to("[data-label]", { autoAlpha: 1, y: 0, duration: 0.4 }, END);
        tl.to("[data-part]", { opacity: 1, duration: 0.4 }, END);
        tl.to("[data-solve]", { autoAlpha: 1, y: 0, duration: 0.5 }, END + 0.2);
      });

      // Mobile and reduced motion: no pin at all. Everything on, revealed in
      // place, read top to bottom like any other page.
      mm.add("(max-width: 767px), (prefers-reduced-motion: reduce)", () => {
        gsap.set("[data-label], [data-solve]", { autoAlpha: 1, y: 0 });
        gsap.set("[data-part]", { opacity: 1 });
      });

      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    // pt-14 clears the fixed header: pinning at "top top" otherwise slides
    // the first line of the scene underneath it.
    <div ref={root} className="md:flex md:min-h-dvh md:items-center md:pt-14">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 md:grid-cols-2">
        <div className="relative mx-auto w-full max-w-[30rem]">
          <div className="mx-auto w-[40%]">
            <PoreFigure />
          </div>
          {LABELS.map((l) => (
            <span
              key={l.key}
              data-label={l.key}
              className={`pointer-events-none absolute w-[28%] text-[0.68rem] leading-tight ${
                l.side === "left" ? "left-0 text-right" : "right-0"
              }`}
              style={{ top: l.top }}
            >
              <span className="font-mono text-base text-tea">{l.sym}</span>{" "}
              <span className="text-ink">{l.name}</span>
              <br />
              <span className="text-muted">{l.note}</span>
            </span>
          ))}
        </div>

        <div>
          <p className="label">The Washburn equation, 1921</p>

          {/* Rendered once, in final layout. Only colour and transform move. */}
          <p
            role="math"
            aria-label="L of t equals the square root of, gamma times D times cosine theta times t, divided by four eta"
            className="mt-4 border-l-2 border-edge bg-sunk p-4 font-mono text-base text-steam"
          >
            L(t) = √( <span data-term="gamma" className="inline-block">γ</span> ·{" "}
            <span data-term="D" className="inline-block">D</span> · cos{" "}
            <span data-term="theta" className="inline-block">θ</span> · t / 4
            <span data-term="eta" className="inline-block">η</span> )
          </p>

          <p className="mt-5 text-sm leading-relaxed text-muted">
            Four quantities, and only one of them is yours to change. The tea&apos;s
            temperature moves η and γ. The biscuit fixes D and θ. Nothing here is
            a fudge factor.
          </p>

          <div data-solve className="mt-6">
            <p className="label">Turned around, which is what we need</p>
            <p
              role="math"
              aria-label="t equals four eta L squared, divided by gamma D cosine theta"
              className="mt-3 border-l-2 border-tea/50 bg-tea/5 p-4 font-mono text-base text-tea"
            >
              t = 4η · L² / ( γ · D · cos θ )
            </p>
            <p className="mt-3 text-sm leading-relaxed">
              Washburn asks how far the tea got. A dunker asks how long they
              have. Same equation, solved for the other letter, and that is
              the number this site puts a stopwatch on.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

/**
 * Scene 5 — the square root, felt rather than asserted.
 *
 * The one place on the site where scrubbing is right: the scroll IS time.
 * There is no prose inside the scrubbed region, only a curve, a dot and two
 * numbers, so nobody can scroll past a sentence they needed.
 */
export function RootTScene() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const CURVE_W = 300;
      const CURVE_H = 150;

      // L ∝ √t, drawn as a path so the shape is honest rather than eyeballed.
      const pts = Array.from({ length: 61 }, (_, i) => {
        const t = i / 60;
        return `${(t * CURVE_W).toFixed(1)},${(CURVE_H - Math.sqrt(t) * CURVE_H).toFixed(1)}`;
      });
      const curve = root.current?.querySelector("[data-curve]");
      curve?.setAttribute("d", `M${pts.join(" L")}`);

      const set = (p: number) => {
        const t = Math.max(0, Math.min(1, p));
        const l = Math.sqrt(t);
        gsap.set("[data-dot]", { attr: { cx: t * CURVE_W, cy: CURVE_H - l * CURVE_H } });
        gsap.set("[data-wet]", { attr: { height: Math.max(0.5, l * 54), y: 86 - l * 54 } });
        const secs = root.current?.querySelector("[data-secs]");
        const mms = root.current?.querySelector("[data-mms]");
        if (secs) secs.textContent = (t * 10).toFixed(1);
        if (mms) mms.textContent = (l * 6).toFixed(2);
      };

      mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
        const st = ScrollTrigger.create({
          trigger: root.current,
          start: "top top",
          // Short, for the same reason the equation scene is. See there.
          end: "+=900",
          pin: true,
          scrub: true,
          anticipatePin: 1,
          onUpdate: (self) => set(self.progress),
        });
        set(0);
        return () => st.kill();
      });

      // No pin on a phone, and none for reduced motion: show the end state,
      // which is the honest one — ten seconds in, fully soaked.
      mm.add("(max-width: 767px), (prefers-reduced-motion: reduce)", () => set(1));

      return () => mm.revert();
    },
    { scope: root }
  );

  return (
    <div ref={root} className="md:flex md:min-h-dvh md:items-center md:pt-14">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-10 md:grid-cols-2">
        <div>
          <h2 className="display text-2xl text-tea">
            The first second does more damage than the fifth
          </h2>
          <p className="mt-4 text-sm leading-relaxed">
            That square root is the whole shape of a dunk. Tea does not climb
            at a steady rate: it rushes in, then slows. Half the soaking that
            ten seconds will do is already done at two and a half.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Which is why &ldquo;just be quick&rdquo; is worse advice than it
            sounds. Quick is not a small version of slow. The damage is already
            mostly done by the time you have decided to lift.
          </p>
          <dl className="mt-6 flex gap-8">
            <div>
              <dt className="label">elapsed</dt>
              <dd className="font-mono text-3xl tabular-nums text-tea">
                <span data-secs>0.0</span>
                <span className="ml-1 text-sm text-muted">s</span>
              </dd>
            </div>
            <div>
              <dt className="label">tea has climbed</dt>
              <dd className="font-mono text-3xl tabular-nums text-steam">
                <span data-mms>0.00</span>
                <span className="ml-1 text-sm text-muted">mm</span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex items-end gap-5">
          <svg viewBox="-16 -14 334 192" className="h-auto w-full max-w-sm" aria-hidden="true">
            <path d="M0 150 H300 M0 0 V150" stroke="var(--color-edge)" strokeWidth="1.5" fill="none" />
            <path data-curve d="" fill="none" stroke="var(--color-tea-bright)" strokeWidth="2.5" />
            <circle data-dot cx="0" cy="150" r="5" fill="var(--color-tea-bright)" />
            <text x="300" y="166" textAnchor="end" className="fill-muted" fontSize="10">
              time →
            </text>
            <text x="-4" y="8" className="fill-muted" fontSize="10">
              L
            </text>
          </svg>

          {/* The same number, on a biscuit, because a curve is not a biscuit. */}
          <svg viewBox="0 28 48 62" className="h-28 w-auto shrink-0 sm:h-40" aria-hidden="true">
            <rect x="6" y="32" width="36" height="54" rx="3" fill="var(--art-crumb)" />
            <rect data-wet x="6" y="85.5" width="36" height="0.5" rx="2" fill="var(--art-tea)" />
            <rect x="6" y="32" width="36" height="54" rx="3" fill="none" stroke="var(--art-ink)" strokeWidth="1" />
          </svg>
        </div>
      </div>
    </div>
  );
}
