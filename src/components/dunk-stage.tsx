"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { play } from "@/lib/sound";
import { MOTION, gsap, useGSAP } from "@/lib/gsap";
import { usePress } from "@/lib/motion";
import {
  LIFTED_ROTATION,
  SWING,
  Teacup,
  VIEWBOX,
  depthAtRotation,
  guideYFor,
  mmAtGuideY,
  rotationForDepth,
  type CupPhase,
} from "@/components/teacup";
import { CupCustomiser, type Cup, DEFAULT_CUP_STATE, loadCup, saveCup } from "@/components/cup-customiser";
import { previewDunk, requestDunk } from "@/app/actions";
import { loadName, rememberMine } from "@/app/witness/name";
import {
  BISCUITS,
  DEPTH_MAX_MM,
  DEPTH_MIN_MM,
  criticalSoakMm,
  soakedMm,
  type Biscuit,
  POUR_MIN_C,
  POUR_MAX_C,
} from "@/lib/washburn";

/** The event schema accepts 0.5–12 s. Hold longer and it is still 12. */
const MIN_S = 0.5;
const MAX_S = 12;

/**
 * The Apparatus pours the tea, and never says how hot.
 *
 * You read it off the steam — more wisps, brighter and faster, means hotter,
 * and hotter tea is thinner tea that wicks into a biscuit faster. Giving the
 * number away would turn a judgement call into arithmetic; withholding it is
 * what makes two dunks at the same depth land differently.
 */

type Phase = "aiming" | "descending" | "soaking" | "lifting" | "sent";

/**
 * The act, in two taps.
 *
 * A translucent forearm swings the biscuit up and down over the tea. Tap once
 * and the swing freezes: wherever it stopped is how deep the hand will go, and
 * the timer starts the moment the biscuit touches the tea. Tap again and the
 * hand lifts it out.
 *
 * The skill is entirely in *when* you tap, which is what makes this a
 * fairground game rather than a form. Everything the machine does with the
 * result is hidden until somebody asks to see it.
 */
export function DunkStage({
  /**
   * Hero mode: the cup and the one control, nothing else. The hero's job is
   * to get a hand on the thing in a single gesture; /play is where the
   * customiser and the explaining live.
   */
  compact = false,
}: { compact?: boolean } = {}) {
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  usePress("button", stage);

  const [biscuit, setBiscuit] = useState<Biscuit | null>(null);
  const [tempC, setTempC] = useState(POUR_MIN_C);
  const [cup, setCup] = useState<Cup>(DEFAULT_CUP_STATE);
  const [phase, setPhase] = useState<Phase>("aiming");
  const [depthMm, setDepthMm] = useState((DEPTH_MIN_MM + DEPTH_MAX_MM) / 2);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reduced, setReduced] = useState(false);

  /** Live depth under the swinging hand. A ref, so the swing never re-renders. */
  const liveDepth = useRef(depthMm);
  const swing = useRef<gsap.core.Tween | null>(null);
  const enteredAt = useRef(0);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setCup(loadCup());
  }, []);

  // Coming back to the bench, and the reason /play looked dead.
  //
  // A successful dunk ends by fading this whole stage out -- `gsap.to(root,
  // { autoAlpha: 0 })` -- and then navigating to /dunk/[id]. autoAlpha
  // writes `opacity: 0; visibility: hidden` as INLINE STYLE on the root, and
  // nothing ever took it off again.
  //
  // React 19 keeps the previous route's tree mounted and hidden so it can
  // come back instantly, which is exactly what it should do. But coming back
  // meant coming back to the node that fade had left invisible, still
  // carrying `phase === "sent"`, so the button had no onClick and was
  // disabled. The page heading sits outside this root and kept rendering,
  // which is why the report was "empty screen, I just see the text".
  //
  // So undo both on the way in, every time this is shown and not only on
  // first mount. Guarded on "sent" so a dunk that is genuinely in flight is
  // never reset out from under the dunker mid-soak.
  useEffect(() => {
    if (stage.current) gsap.set(stage.current, { autoAlpha: 1 });
    setPhase((p) => (p === "sent" ? "aiming" : p));
    setError(null);
    setElapsed((e) => (e === 0 ? e : 0));
  }, []);

  // The Apparatus provides the biscuit and pours the tea. Both are chosen
  // after mount so the server and the client cannot disagree, and the pause
  // reads as the machine deciding rather than as a slow page.
  useEffect(() => {
    const t = setTimeout(() => {
      setBiscuit(BISCUITS[Math.floor(Math.random() * BISCUITS.length)]);
      setTempC(POUR_MIN_C + Math.random() * (POUR_MAX_C - POUR_MIN_C));
    }, 700);
    return () => clearTimeout(t);
  }, []);

  // DAY 8 — one event per nudge of a control. Inngest collapses the burst.
  useEffect(() => {
    if (!biscuit) return;
    const t = setTimeout(() => {
      void previewDunk({
        biscuitId: biscuit.id,
        teaTempC: tempC,
        seconds: 3,
        immersionMm: depthMm,
      }).catch(() => undefined);
    }, 150);
    return () => clearTimeout(t);
  }, [biscuit, tempC, depthMm]);

  // --- the swing ----------------------------------------------------------
  useGSAP(
    () => {
      if (!biscuit || reduced || phase !== "aiming") return;

      const root = stage.current;
      const arm = root?.querySelector("[data-arm]");
      const wrists = root?.querySelectorAll("[data-wrist]");
      const readout = root?.querySelector("[data-depth-readout]");
      const guideLine = root?.querySelector("[data-guide-line]");
      const guideLabel = root?.querySelector("[data-guide-label]");
      if (!arm) return;

      // quickSetter, not gsap.set: these run every frame and quickSetter is
      // the zero-overhead immediate write built for exactly that. (quickTo
      // would be wrong here — it starts a tween of its own, and this value is
      // already being driven by one.)
      const setArm = gsap.quickSetter(arm, "rotation", "deg");
      const setWrist = wrists?.length
        ? gsap.quickSetter(wrists, "rotation", "deg")
        : null;

      const state = { deg: SWING.top };
      swing.current = gsap.to(state, {
        deg: SWING.bottom,
        // A hand holding something over a cup does not keep metronome time.
        // Each visit gets its own period, and starts somewhere of its own in
        // the arc rather than always from the top.
        duration: gsap.utils.random(1.25, 1.75),
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        onUpdate: () => {
          setArm(state.deg);
          // The wrist counter-rotates, so the hand and biscuit stay level
          // while the forearm swings. Without this the biscuit inherits the
          // arm's rotation, enters the tea visibly tilted, and at depth its
          // corner swings outside the glass.
          setWrist?.(-state.deg);

          const mm = depthAtRotation(state.deg);
          liveDepth.current = mm;
          if (readout) readout.textContent = `${mm.toFixed(1)} mm`;

          // The guide has to agree with the readout, so it is driven from the
          // same number on the same frame rather than from React state that
          // only settles when the dunker taps.
          const y = guideYFor(mm);
          if (guideLine) gsap.set(guideLine, { attr: { y1: y, y2: y } });
          if (guideLabel) {
            gsap.set(guideLabel, { attr: { y: y + 15 } });
            guideLabel.textContent = `${mm.toFixed(0)} mm`;
          }
        },
      });
      swing.current.progress(gsap.utils.random(0, 1));

      return () => {
        swing.current?.kill();
        swing.current = null;
      };
    },
    { dependencies: [biscuit?.id, reduced, phase], scope: stage }
  );

  /**
   * Put the hand where this depth says, immediately.
   *
   * Shared by the drag and by the committed descent. The swing does not use
   * it: that runs sixty times a second and has its own quickSetter.
   */
  const placeArm = useCallback((mm: number) => {
    const root = stage.current;
    const arm = root?.querySelector("[data-arm]");
    if (!arm) return;
    const r = rotationForDepth(mm);
    gsap.set(arm, { rotation: r });
    const wrists = root?.querySelectorAll("[data-wrist]");
    if (wrists?.length) gsap.set(wrists, { rotation: -r });
  }, []);

  const startSoaking = useCallback(() => {
    enteredAt.current = performance.now();
    play("plip"); // Entry. A bubble pinching off, so the pitch rises.
    setPhase("soaking");
    ticker.current = setInterval(
      () => setElapsed((performance.now() - enteredAt.current) / 1000),
      100
    );
  }, []);

  /** Tap one: freeze the swing, lower the hand, start the clock on entry. */
  const lock = useCallback(() => {
    if (phase !== "aiming" || !biscuit) return;
    setError(null);

    const mm = reduced ? depthMm : liveDepth.current;
    setDepthMm(mm);
    swing.current?.kill();
    swing.current = null;
    setPhase("descending");

    const root = stage.current;
    const arm = root?.querySelector("[data-arm]");
    const wrists = root?.querySelectorAll("[data-wrist]");
    if (!arm) {
      startSoaking();
      return;
    }

    // Minimum-jerk, which is the trajectory a human arm actually produces:
    // a symmetric bell-shaped velocity profile with zero velocity AND zero
    // acceleration at both ends. The wrist trails the forearm by ~70ms,
    // because nothing in a limb moves in phase.
    //
    // Reduced motion gets the same move, shorter and linear, and without the
    // wrist lag. It used to get no move at all -- `|| reduced` here returned
    // before the hand was touched, so the clock ran and the wet line climbed
    // while the biscuit hung sixty-one pixels above the tea. A biscuit going
    // into tea is not decoration on this page; it is the page. What reduced
    // motion is owed is the absence of flourish, not the absence of the act.
    const target = rotationForDepth(mm);
    const tl = gsap.timeline({ onComplete: startSoaking });
    tl.to(
      arm,
      {
        rotation: target,
        duration: reduced ? 0.3 : 0.8,
        ease: reduced ? "none" : MOTION.reach,
      },
      0
    );
    if (wrists?.length) {
      tl.to(
        wrists,
        {
          rotation: -target,
          duration: reduced ? 0.3 : 0.85,
          ease: reduced ? "none" : MOTION.reach,
        },
        reduced ? 0 : MOTION.wristLag
      );
    }
  }, [phase, biscuit, reduced, depthMm, startSoaking]);

  /* --- the drag ----------------------------------------------------------
   *
   * With the swing switched off there still has to be a way to choose a
   * depth, and the range input that used to do it was the wrong one: an
   * abstract slider at the bottom of the page says nothing about the cup it
   * is aiming into, and the hand never moved, so the biscuit soaked in
   * mid-air sixty-one pixels above the tea.
   *
   * So the biscuit is the control. Press it, pull it down, and it goes into
   * the tea under your finger at one finger pixel to one biscuit pixel --
   * the only honest ratio, since the biscuit really can only travel sixty-six
   * user units from the surface to the bottom of the glass. Let go and that
   * is your dunk.
   *
   * No loop, no oscillation, nothing that moves unless a finger moves it,
   * which is what reduced motion is actually asking for.
   */
  const drag = useRef<{ startY: number; startMm: number; k: number; moved: boolean } | null>(null);

  const onGripDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== "aiming" || !biscuit) return;
    const svg = stage.current?.querySelector("svg");
    if (!svg) return;
    // The SVG scales with the column, so a pixel of finger is only worth a
    // fixed number of user units once you have measured the thing on screen.
    const k = svg.getBoundingClientRect().height / VIEWBOX.h;
    if (!k) return;
    drag.current = { startY: e.clientY, startMm: depthMm, k, moved: false };
    // Capture, or the drag dies the moment the biscuit moves out from under
    // the grip -- which it does immediately, because that is the point.
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onGripMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // Three pixels of slop, so a thumb that rolls slightly on a tap is
    // still a tap.
    if (Math.abs(e.clientY - d.startY) > 3) d.moved = true;
    if (!d.moved) return;
    const mm = mmAtGuideY(guideYFor(d.startMm) + (e.clientY - d.startY) / d.k);
    setDepthMm(mm);
    placeArm(mm);
  };

  const onGripUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (phase !== "aiming" || !biscuit) return;
    // Let go and it is in. After a real drag the biscuit is already at
    // depth, so there is no descent left to play and the clock starts here,
    // which is what the copy promises. A press that never moved is a tap on
    // the biscuit, and a tap has to lower it first -- otherwise it soaks in
    // mid-air, which is the whole bug this replaced.
    if (d.moved) startSoaking();
    else lock();
  };

  /** Tap two: lift it out, and live with whatever that was. */
  const lift = useCallback(() => {
    if (phase !== "soaking" || !biscuit) return;
    if (ticker.current) clearInterval(ticker.current);

    const seconds = Math.min(
      MAX_S,
      Math.max(MIN_S, (performance.now() - enteredAt.current) / 1000)
    );
    setElapsed(seconds);
    play("drip"); // Out again, heavier and wetter than it went in.
    setPhase("lifting");

    const root = stage.current;
    const arm = root?.querySelector("[data-arm]");
    const wrists = root?.querySelectorAll("[data-wrist]");
    if (arm) {
      const tl = gsap.timeline();
      tl.to(
        arm,
        {
          rotation: LIFTED_ROTATION,
          duration: reduced ? 0.3 : 0.62,
          ease: reduced ? "none" : MOTION.reach,
        },
        0
      );
      if (wrists?.length) {
        tl.to(
          wrists,
          {
            rotation: -LIFTED_ROTATION,
            duration: reduced ? 0.3 : 0.66,
            ease: reduced ? "none" : MOTION.reach,
          },
          reduced ? 0 : MOTION.wristLag
        );
      }
      if (!reduced) {
        // The corrective submovement. A real arm arrives in two parts: a
        // ballistic reach and a small settle, and without the second one the
        // stop reads as a keyframe. This one IS a flourish, so reduced
        // motion does without it -- it comes out of the tea and stops.
        tl.to(arm, { rotation: LIFTED_ROTATION - 0.35, duration: 0.18, ease: "power1.inOut" });
        tl.to(arm, { rotation: LIFTED_ROTATION, duration: 0.22, ease: "power1.inOut" });
      }
    }

    void (async () => {
      try {
        // Let the lift play out before the page changes under it.
        //
        // The lift is ~1.0s including the settle, and the beat after it is
        // the only moment the wet line is visible — while the biscuit is in
        // the tea you cannot see how far the tea climbed, and by the next
        // page the physics is still being computed. Cutting away at the top
        // of the lift threw away the one thing the dunker came to see.
        const [id] = await Promise.all([
          requestDunk({
            biscuitId: biscuit.id,
            teaTempC: tempC,
            requestedSeconds: Number(seconds.toFixed(2)),
            requestedDepthMm: Number(depthMm.toFixed(2)),
            // Read here rather than from state: the gate on /play writes it
            // to the same key the bench uses, so whichever side of the app
            // asked first, both roles answer to one name.
            ...(loadName() ? { dunkerName: loadName() } : {}),
            ...(cup.color ? { cupColor: cup.color } : {}),
            ...(cup.text ? { cupText: cup.text } : {}),
          }),
          // Both modes wait now. The beat exists so the wet line can be
          // read, and that is worth the same to everybody; it used to be
          // skipped under reduced motion only because nothing moved.
          new Promise((r) => setTimeout(r, 1900)),
        ]);
        // This browser sent it, so this browser does not get to rule on it.
        rememberMine(id);
        setPhase("sent");
        if (root && !reduced) {
          await new Promise<void>((resolve) => {
            gsap.to(root, {
              autoAlpha: 0,
              duration: 0.45,
              ease: MOTION.move,
              onComplete: resolve,
            });
          });
        }
        router.push(`/dunk/${id}`);
      } catch (e) {
        // Never show the dunker what a Server Action throws.
        //
        // Next.js replaces every server-side error message with an opaque
        // digest in a production build, so `e.message` here is React's own
        // "Minified React error #441; visit react.dev/errors/441" -- which
        // this stage was faithfully printing under the cup as though it were
        // an explanation. The cause is on the server and belongs in the
        // server's logs; the dunker gets a sentence and another go.
        console.error("the dunk was not accepted", e);
        setError("The Apparatus did not take it. Try once more.");
        setPhase("aiming");
        setElapsed(0);
        // Whatever the lift did to the stage, give it back: the dunker is
        // about to be asked to try again and needs to be able to see it.
        if (root) gsap.set(root, { autoAlpha: 1 });
      }
    })();
  }, [phase, biscuit, tempC, depthMm, cup, reduced, router]);

  useEffect(() => () => {
    if (ticker.current) clearInterval(ticker.current);
  }, []);

  // Space or Enter does whatever the one button does, so the whole act is
  // operable without a pointer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (phase === "aiming") lock();
      else if (phase === "soaking") lift();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, lock, lift]);

  // Only once it is actually in the tea. This was computed in every phase,
  // and because capillary rise goes as sqrt(t) the curve is steep near zero:
  // the 1ms floor on `elapsed` was enough to show a biscuit as a third wet
  // before it had touched anything.
  const inTheTea = phase === "soaking" || phase === "lifting" || phase === "sent";
  const soak =
    biscuit && inTheTea
      ? soakedMm(biscuit, tempC, Math.max(elapsed, 0.001), depthMm) / criticalSoakMm(biscuit)
      : 0;

  const cupPhase: CupPhase =
    phase === "aiming" ? "ready" : phase === "soaking" ? "dunking" : "locked";

  const busy = phase === "lifting" || phase === "sent";

  return (
    <div ref={stage} className="flex w-full flex-col items-center">
      {/* The sticky band is full width and the cup is centred inside it.
          Backing only the cup's own box left the prose behind it sticking
          out down both sides as clipped half-letters, which reads as a
          rendering fault rather than as a pinned cup. */}
      <div
        className={
          compact ? "contents" : "sticky top-2 z-10 flex w-full justify-center bg-void pb-2 pt-2"
        }
      >
      <div
        // Capped by height, not width. The viewBox is 320x340, so the drawing
        // is taller than it is wide and a width cap alone pushes the control
        // below the fold on any laptop. 39dvh of width is about 42dvh of
        // drawing, which leaves the thing you press on the same screen.
        // Sticky on /play, and this is the whole of the cup-and-customiser
        // fix. The customiser lives at the bottom of a tall single column,
        // so typing your name onto the cup meant typing it onto something
        // that had scrolled off the top of the screen -- you only found out
        // what it looked like by scrolling back up. Pinning the cup means
        // the text, the colour and the steam are all still in front of you
        // while you change them. Opaque, because the cup is a transparent
        // SVG and the page scrolls underneath it.
        //
        // Not in the hero: there the cup IS the page, and nothing scrolls
        // past it to need pinning.
        className={`relative w-full ${
          compact ? "max-w-[232px]" : "max-w-[min(380px,39dvh)]"
        }`}
      >
        <Teacup
          biscuit={biscuit}
          tempC={tempC}
          phase={cupPhase}
          soak={soak}
          showArm
          // In both modes. Withholding it under reduced motion was the
          // other half of the problem: the depth control had no visible
          // connection to the cup it was aiming into.
          guideMm={phase === "aiming" ? depthMm : null}
          timerSeconds={phase === "soaking" || phase === "lifting" ? elapsed : null}
          cupColor={cup.color}
          cupText={cup.text}
          className="w-full select-none"
        />

        {/* The grab area over the biscuit's resting place, in percentages of
            the 320x340 viewBox so it tracks the drawing at any width.
            Deliberately NOT the whole cup: touch-action:none is what stops
            the browser stealing a downward drag to scroll the page, and on a
            350px sticky cup that would leave a phone with nowhere left to
            scroll. The top of the cup grabs; the rest of it scrolls. */}
        {reduced && biscuit && phase === "aiming" ? (
          <div
            onPointerDown={onGripDown}
            onPointerMove={onGripMove}
            onPointerUp={onGripUp}
            onPointerCancel={onGripUp}
            className="absolute left-[25%] top-[8%] h-[38%] w-[50%] cursor-grab touch-none active:cursor-grabbing"
            aria-hidden
          />
        ) : null}
      </div>
      </div>

      {/* The depth, for anyone not using the drag.
          Above the button, because you choose the depth and then you commit,
          and it used to sit below both the button and the explaining -- so
          you met the thing that ends the decision before the thing that
          makes it. It is also the keyboard path to a depth, and the
          single-pointer alternative to the drag that WCAG 2.5.7 asks for,
          which is why dragging did not replace it. Both write the same
          number, so the slider, the guide line on the cup and the readout on
          the button cannot disagree. */}
      {reduced && phase === "aiming" ? (
        <div className="mt-5 w-full max-w-sm">
          <div className="flex items-baseline justify-between">
            <label className="label" htmlFor="depth">
              How deep, exactly
            </label>
            <span className="text-sm text-tea">{depthMm.toFixed(1)} mm</span>
          </div>
          <input
            id="depth"
            type="range"
            min={DEPTH_MIN_MM}
            max={DEPTH_MAX_MM}
            step={0.5}
            value={depthMm}
            onChange={(e) => setDepthMm(Number(e.target.value))}
            className="mt-3"
          />
        </div>
      ) : null}

      {/* One control, whose job changes with the state of the biscuit. The
          depth lives INSIDE it rather than in a caption underneath, because
          the number you are deciding on belongs on the thing you press. */}
      <button
        type="button"
        onClick={phase === "aiming" ? lock : phase === "soaking" ? lift : undefined}
        disabled={!biscuit || phase === "descending" || busy}
        className={`w-full max-w-sm touch-none select-none border-2 border-tea bg-tea/15 px-4 text-tea transition-colors hover:bg-tea/25 active:bg-tea/35 disabled:opacity-40 ${compact ? "mt-3 py-4" : "mt-4 py-5"}`}
      >
        <span className="block text-base tracking-[0.25em]">
          {!biscuit
            ? "FINDING YOU A BISCUIT…"
            : phase === "aiming"
              ? "TAP TO DUNK IT"
              : phase === "descending"
                ? "GOING IN…"
                : phase === "soaking"
                  ? "TAP TO LIFT IT OUT"
                  : "LIFTING…"}
        </span>

        {/* The live depth, in tabular figures so the digits do not jitter as
            they change — without that it reads as cheap. */}
        {biscuit && phase === "aiming" ? (
          <span
            data-depth-readout
            className={`mt-1 block font-mono tabular-nums ${compact ? "text-3xl" : "text-3xl sm:text-4xl"}`}
          >
            {depthMm.toFixed(1)} mm
          </span>
        ) : null}

        {biscuit && (phase === "aiming" || phase === "soaking") ? (
          <span className="mt-2 block text-xs tracking-wide text-muted">
            {reduced && phase === "aiming" ? (
              "or drag the biscuit in yourself"
            ) : (
              <>
                or press <kbd className="text-tea">Space</kbd>
              </>
            )}
          </span>
        ) : null}
      </button>

      <p
        className={`max-w-sm text-center text-sm text-muted ${compact ? "mt-2 min-h-6 text-xs" : "mt-3 min-h-10"}`}
        aria-live="polite"
      >
        {error ? (
          <span className="text-lost">{error}</span>
        ) : !biscuit ? (
          <span className="steeping">The Apparatus is choosing a biscuit for you.</span>
        ) : phase === "aiming" ? (
          reduced
            ? "Drag the biscuit down into the tea. The clock starts the moment you let go."
            : "The hand is swinging. Tap when it is as deep as you dare."
        ) : phase === "soaking" ? (
          "It is in the tea. Every moment costs it something."
        ) : (
          "Done. Nothing can be adjusted now."
        )}
      </p>

      {/* No thermometer. You get the steam, and that is the game. Hidden in
          the hero, where the job is to get a hand on it in one gesture;
          /play is where the explaining happens. */}
      {compact ? null : (
      <div className="mt-8 w-full max-w-sm border-t border-line pt-6">
        <p className="label">How hot is it</p>
        <p className="mt-2 text-sm text-muted">
          Nobody will tell you. Count the steam before you commit. More of it,
          brighter and faster, means hotter tea, and hot tea is thin tea that
          soaks into a biscuit far quicker than it looks like it should.
        </p>
      </div>
      )}

      {compact ? null : (
        <CupCustomiser
          cup={cup}
          onChange={(next) => {
            setCup(next);
            saveCup(next);
          }}
          disabled={phase !== "aiming"}
        />
      )}
    </div>
  );
}
