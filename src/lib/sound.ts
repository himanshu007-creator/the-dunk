/**
 * Every sound on this site, synthesised. No audio files, no network, no decode.
 *
 * The measurement that settled it: 0.3 s of Opus is about 1.2 KB, AAC 3.8 KB,
 * MP3 2.7 KB, and an oscillator is 0 bytes. MP3 is the worst of the three for
 * this job regardless of size, because the format prepends 576–1152 samples of
 * encoder delay, which smears exactly the kind of transient we want. And
 * Safari's decodeAudioData still carries asterisks around Opus.
 *
 * The physics is a gift here. A water drop is not a "plink" of fixed pitch: it
 * is a bubble pinched off under the surface, and as it shrinks its resonance
 * RISES (Minnaert). A sine gliding 420 → 980 Hz in 130 ms reads as water to
 * everybody, and it is four lines of code.
 */

type Voice = "plip" | "drip" | "tick" | "held" | "broke" | "tap";

const MUTE_KEY = "the-dunk:muted";
const FLOOR = 0.0001; // exponentialRampToValueAtTime(0) throws. Never pass 0.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
const lastAt = new Map<Voice, number>();
const listeners = new Set<() => void>();

export function isMuted(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function isReady(): boolean {
  return ctx !== null;
}

/** Subscribe to mute/unlock changes, for the header toggle. */
export function onSoundChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const announce = () => listeners.forEach((f) => f());

/**
 * Build the audio graph. MUST be called synchronously inside a real user
 * gesture — not after an await, not on an effect, not on scroll.
 *
 * A context constructed before any gesture is born `suspended`, and a later
 * resume() from a non-gesture path silently does nothing. The symptom is the
 * worst kind: the first few taps are mute and then it starts working, which
 * looks like a flaky browser rather than a bug in here.
 */
export function unlockSound() {
  if (typeof window === "undefined") return;

  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    announce();
    return;
  }

  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;

  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = isMuted() ? FLOOR : 0.18; // ≈ −15 dBFS. Present, not loud.
  master.connect(ctx.destination);

  // One short noise buffer, shared by every voice that needs grit.
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // A backgrounded tab has no business making noise.
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (!isMuted()) void ctx.resume();
  });

  announce();
}

export function setMuted(muted: boolean) {
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  if (master && ctx) {
    master.gain.setTargetAtTime(muted ? FLOOR : 0.18, ctx.currentTime, 0.02);
  }
  announce();
}

/** A gain envelope that starts now and dies cleanly. */
function env(start: number, peak: number, attack: number, decay: number) {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(FLOOR, start);
  g.gain.exponentialRampToValueAtTime(peak, start + attack);
  g.gain.exponentialRampToValueAtTime(FLOOR, start + attack + decay);
  g.connect(master!);
  return g;
}

export function play(voice: Voice) {
  if (!ctx || !master || isMuted()) return;
  if (ctx.state === "suspended") return; // Never resume off a non-gesture path.

  // Retrigger guard on the AUDIO clock, not Date.now(): a double-tap must not
  // stack two copies of the same transient into a click.
  const now = ctx.currentTime;
  const last = lastAt.get(voice) ?? -1;
  if (now - last < 0.05) return;
  lastAt.set(voice, now);

  switch (voice) {
    // Entry. Minnaert: the bubble shrinks, so the pitch goes UP.
    case "plip": {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(420, now);
      o.frequency.exponentialRampToValueAtTime(980, now + 0.1);
      o.connect(env(now, 0.9, 0.004, 0.12));
      o.start(now);
      o.stop(now + 0.2);
      break;
    }

    // Coming out wet: lower, slower, with a little cling.
    case "drip": {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(300, now);
      o.frequency.exponentialRampToValueAtTime(620, now + 0.16);
      o.connect(env(now, 0.7, 0.01, 0.2));
      o.start(now);
      o.stop(now + 0.35);
      break;
    }

    // The clock. Almost nothing — a tick you notice only if it stops.
    case "tick": {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(1600, now);
      o.connect(env(now, 0.18, 0.002, 0.03));
      o.start(now);
      o.stop(now + 0.06);
      break;
    }

    case "tap": {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(760, now);
      o.frequency.exponentialRampToValueAtTime(520, now + 0.05);
      o.connect(env(now, 0.35, 0.003, 0.05));
      o.start(now);
      o.stop(now + 0.12);
      break;
    }

    // It held. A small rising third; relief, not fanfare.
    case "held": {
      [523.25, 659.25].forEach((f, i) => {
        const t = now + i * 0.09;
        const o = ctx!.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(f, t);
        o.connect(env(t, 0.5, 0.01, 0.3));
        o.start(t);
        o.stop(t + 0.45);
      });
      break;
    }

    // It broke. A snap, then the crumb hitting the tea.
    case "broke": {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400, now);
      bp.frequency.exponentialRampToValueAtTime(700, now + 0.12);
      bp.Q.value = 1.4;
      src.connect(bp).connect(env(now, 0.6, 0.002, 0.14));
      src.start(now);
      src.stop(now + 0.25);

      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(220, now + 0.06);
      o.frequency.exponentialRampToValueAtTime(90, now + 0.3);
      o.connect(env(now + 0.06, 0.45, 0.01, 0.28));
      o.start(now + 0.06);
      o.stop(now + 0.45);
      break;
    }
  }
}
