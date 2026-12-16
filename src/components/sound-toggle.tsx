"use client";

import { useEffect, useState } from "react";
import { isMuted, isReady, onSoundChange, play, setMuted, unlockSound } from "@/lib/sound";

/**
 * Sound on or off, and a way in for anyone who dismissed the splash quietly.
 *
 * Note what this does NOT do: it does not follow prefers-reduced-motion.
 * That setting is vestibular, not auditory, and sound already has its own
 * control — this one. The one coupling that is right comes free: a tick that
 * punctuates an animation reduced motion removed simply never fires.
 */
export function SoundToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const sync = () => setOn(isReady() && !isMuted());
    sync();
    return onSoundChange(sync);
  }, []);

  return (
    <button
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      title={on ? "Sound on" : "Sound off"}
      onClick={() => {
        if (!isReady()) {
          unlockSound(); // Synchronous, inside the click. It has to be.
          setMuted(false);
          play("tap");
          return;
        }
        const next = !on;
        setMuted(!next);
        if (next) play("tap");
      }}
      className="inline-flex min-h-11 min-w-11 items-center justify-center text-muted transition-colors hover:text-tea"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 9v6h4l5 4V5L8 9H4z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {on ? (
          <>
            <path d="M16.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </>
        ) : (
          <path d="M17 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}
