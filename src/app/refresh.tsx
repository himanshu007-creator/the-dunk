"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

/**
 * Keeps a server-rendered page current without fighting the router.
 *
 * It used to call `router.refresh()` on a timer, and that is the thing that
 * made the site feel broken. `router.refresh()` invalidates the WHOLE Router
 * Cache, not just this route, so every tick threw away every prefetched link
 * on the page and they all re-fetched themselves. Measured on a dunk whose
 * run had died hours earlier: 23-25 requests per ten seconds, forever. And
 * when one of those landed on top of a navigation somebody had just started,
 * the navigation itself died --
 *
 *   Failed to fetch RSC payload for /play.
 *   Falling back to browser navigation. TypeError: Failed to fetch
 *
 * -- turning a 250ms soft navigation into a 4.6 second full page load. That
 * is the "UI hangs when I click dunk one" report, and it is a race, which is
 * why it came and went.
 *
 * So now it asks a cheap route handler whether anything has actually changed
 * and only refreshes when the answer is yes. A plain `fetch` is invisible to
 * the Router Cache, so nothing is thrown away while a finger is on its way
 * to a link. Across a whole dunk that is about four refreshes instead of a
 * hundred and twenty.
 *
 * Two things it still refuses to do, both of which it used to do.
 *
 * It does not poll a tab nobody is looking at. React 19 keeps the previous
 * route's tree mounted and hidden for instant back-navigation, so a dunker
 * who wanders off to /physics left this running in a tree with no pixels.
 * `document.hidden` covers the backgrounded tab and the unmount covers the
 * rest.
 *
 * And it checks the moment you come back, rather than waiting out the
 * remainder of an interval that ran down while you were away.
 */
export function Refresh({
  everyMs = 2500,
  stop = false,
  pulse,
  signature = "",
  maxPolls,
  exhausted = null,
  children = null,
}: {
  everyMs?: number;
  /** Nothing left to learn. The strongest version of this component. */
  stop?: boolean;
  /** Where to ask "has anything changed?". A route handler, never an action. */
  pulse: string;
  /** What the server rendered, in the same format the route answers in. */
  signature?: string;
  /**
   * Give up after this many unchanged answers. For the one case where the
   * answer can never change however long you wait: a dunk id that has no
   * record, because the link is wrong or the Apparatus never opened one.
   */
  maxPolls?: number;
  /** Shown in place of `children` once `maxPolls` is used up. */
  exhausted?: ReactNode;
  /**
   * Shown while it is still asking. Lives here rather than beside the
   * component so that giving up REPLACES the waiting message instead of
   * printing a contradiction underneath it.
   */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (stop) return;
    setGaveUp(false);

    let timer: ReturnType<typeof setInterval> | undefined;
    let polls = 0;
    let inFlight: AbortController | undefined;
    let resume: ReturnType<typeof setTimeout> | undefined;
    let done = false;

    const check = async () => {
      // One at a time. A slow answer must not pile up behind itself on a
      // connection that is already the reason the page feels slow.
      if (done || inFlight) return;
      inFlight = new AbortController();
      try {
        const res = await fetch(pulse, { cache: "no-store", signal: inFlight.signal });
        const now = (await res.text()).trim();
        if (done) return;
        if (now !== signature) {
          // Something actually moved. This is the only line in the file that
          // is allowed to cost a round trip to the server.
          router.refresh();
          return;
        }
        polls += 1;
        if (maxPolls !== undefined && polls >= maxPolls) {
          done = true;
          halt();
          setGaveUp(true);
        }
      } catch {
        // A dropped poll is not an event. The next one will do.
      } finally {
        inFlight = undefined;
      }
    };

    const start = () => {
      timer ??= setInterval(() => void check(), everyMs);
    };
    const halt = () => {
      clearInterval(timer);
      timer = undefined;
    };

    const onVisibility = () => {
      if (document.hidden) {
        halt();
      } else if (!done) {
        // Back on screen: catch up first, then resume the cadence.
        void check();
        start();
      }
    };

    /*
     * Get out of the way of a navigation the moment one starts.
     *
     * Only refreshing on real change made the collision rare, not impossible,
     * and the collision is nasty out of all proportion: router.refresh()
     * invalidates the WHOLE Router Cache, so a refresh landing on a soft
     * navigation already in flight kills it --
     *
     *   Failed to fetch RSC payload for /play.
     *   Falling back to browser navigation. TypeError: Failed to fetch
     *
     * -- and a 250ms route change becomes a 4.6 second page load. That is the
     * "I dunk, then try another one and it hangs" report, and the reason it
     * came and went is that it needed the two to coincide.
     *
     * A pointerdown on a link is the earliest honest signal that a navigation
     * is about to happen -- earlier than the click, and early enough to abort
     * the request that would otherwise land on top of it. Capture phase, so
     * nothing can stop it first. The unmount below is what resumes life on
     * the next page: this listener only has to stop THIS one.
     */
    const onLinkPress = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest?.("a[href]")) return;
      halt();
      inFlight?.abort();
      // Standing down is not the same as giving up. A press is not a promise:
      // it may be an in-page #anchor, a new tab, or a finger that slid off
      // and never fired a click, and in all three this page stays exactly
      // where it is and still has something to watch. So resume shortly --
      // unless the navigation really happened, in which case the cleanup
      // below has already cancelled this.
      clearTimeout(resume);
      resume = setTimeout(() => {
        if (!done && !document.hidden) start();
      }, 1500);
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onVisibility);
    document.addEventListener("pointerdown", onLinkPress, true);

    return () => {
      done = true;
      halt();
      clearTimeout(resume);
      // A poll still in flight when the dunker leaves must not land on a
      // page that no longer exists and refresh a route they are not on.
      inFlight?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onVisibility);
      document.removeEventListener("pointerdown", onLinkPress, true);
    };
  }, [router, everyMs, stop, pulse, signature, maxPolls]);

  return <>{gaveUp ? exhausted : children}</>;
}
