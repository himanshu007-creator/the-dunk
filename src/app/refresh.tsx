"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * ponytail: polls the ledger instead of subscribing to Realtime. A run takes
 * minutes and the page only has to show where it got to; the live contraption
 * replaces this later. Stops once the run has settled.
 *
 * Two things it refuses to do, both of which it used to do.
 *
 * It does not poll a tab nobody is looking at. React 19 keeps the previous
 * route's tree mounted and hidden for instant back-navigation, so a dunker
 * who wanders off to /physics left this interval running in a tree with no
 * pixels, once every few seconds, forever. `document.hidden` covers the
 * backgrounded tab and the unmount covers the rest.
 *
 * And it refreshes the moment you come back, rather than waiting out the
 * remainder of an interval that ran down while you were away. Coming back to
 * a stale page and watching it sit there is the failure people actually
 * report; the interval is only for while you are watching.
 */
export function Refresh({ everyMs = 2500, stop = false }: { everyMs?: number; stop?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (stop) return;

    let timer: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      timer ??= setInterval(() => router.refresh(), everyMs);
    };
    const halt = () => {
      clearInterval(timer);
      timer = undefined;
    };

    const onVisibility = () => {
      if (document.hidden) {
        halt();
      } else {
        // Back on screen: catch up first, then resume the cadence.
        router.refresh();
        start();
      }
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);

    return () => {
      halt();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onVisibility);
    };
  }, [router, everyMs, stop]);
  return null;
}
