"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { SoundToggle } from "@/components/sound-toggle";
import { ThemeToggle } from "@/components/theme";

/**
 * The bar, and the menu a phone needs.
 *
 * The desktop bar carried six controls that wanted 481px. A 390px phone
 * gave them 390, a 320px phone 358, so the brand wrapped to two lines, the
 * theme toggle was cut through the middle of the word "night", and the
 * sound button sat entirely off the right edge at x=437. Measured, not
 * guessed: it overflowed at every width below 768.
 *
 * Below `sm` the bar keeps the brand and the one door that matters, and the
 * rest moves behind a burger. Everything from `sm` up is exactly the bar
 * that was there before.
 *
 * A client component, which the old bar did not need to be, because an
 * open/closed menu is state. That buys one thing a CSS-only <details> or
 * checkbox menu cannot do here: the App Router keeps this layout mounted
 * across navigation, so a checkbox would still be checked on the next page
 * and the menu would hang open over it.
 */
export function SiteNav({
  links,
  github,
  githubMenu,
}: {
  links: readonly (readonly [string, string])[];
  /** The GitHub link with its own Suspense'd star count, from the layout. */
  github: ReactNode;
  /**
   * The same link without the count, for the menu. Two nodes rather than one
   * rendered twice: the count is an async server component behind Suspense,
   * and one promise consumed by two boundaries is not a thing worth being
   * clever about for a number nobody reads inside a phone menu.
   */
  githubMenu: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const shut = (focusTrigger: boolean) => {
      setOpen(false);
      if (focusTrigger) trigger.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") shut(true);
    };
    // Pointerdown, not click: a tap that starts outside should dismiss
    // before it can activate whatever it landed on.
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !trigger.current?.contains(t)) shut(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <>
      <div
        className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3 sm:gap-4"
        style={{
          paddingLeft: "max(1.25rem, env(safe-area-inset-left))",
          paddingRight: "max(1.25rem, env(safe-area-inset-right))",
        }}
      >
        {/* Nowrap: squeezed between the doors and the toggles, this broke
            across two lines and took 18px of header height with it. */}
        <Link href="/" className="display whitespace-nowrap text-lg tracking-tight text-tea">
          The Dunk
        </Link>

        <nav className="flex items-center gap-3 text-xs sm:gap-5">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="underline-draw hidden py-1.5 text-muted hover:text-ink sm:inline-block">
              {label}
            </Link>
          ))}
          {/* Both doors, from any page, at any scroll position.
              Judging is half the audience and an unjudged dunk is a dead
              dunk, so the bench cannot be something you have to go looking
              for. On a phone there is room for exactly one of the two in
              the bar, so the bench goes first in the menu instead. */}
          <Link
            href="/witness"
            className="hidden border border-edge px-3 py-1.5 text-muted transition-colors hover:border-tea hover:text-tea sm:inline-block"
          >
            be the judge
          </Link>
          <Link
            href="/play"
            className="whitespace-nowrap border border-edge px-3 py-1.5 text-tea transition-colors hover:border-tea hover:bg-tea/10"
          >
            dunk one
          </Link>

          {/* The source, since the rules require it public and half the
              people who like this will want to read it. The count streams
              in behind its own boundary -- the header must not wait on
              github.com, and if that request never lands the link is
              simply a link. */}
          <span className="hidden items-center gap-3 sm:flex sm:gap-5">
            {github}
            {/* The way back in for anyone who dismissed the splash quietly,
                and the way out for anyone who did not. */}
            <ThemeToggle />
            <SoundToggle />
          </span>

          <button
            ref={trigger}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Menu"}
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-muted transition-colors hover:text-tea sm:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none">
              {open ? (
                <>
                  <path d="M5 5l10 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <path d="M3 6h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M3 10h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M3 14h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </>
              )}
            </svg>
          </button>
        </nav>
      </div>

      {/* Absolute against the fixed header, so it hangs below the bar
          without pushing the page down. Opaque, unlike the bar: five per
          cent of a 48px near-black headline reads straight through a /95
          panel, and the menu looked like a printing fault. Closing on any click inside is what
          covers tapping a link: the navigation is client-side and this
          component never unmounts. */}
      {open ? (
        <div
          ref={panel}
          id="site-menu"
          onClick={() => setOpen(false)}
          className="menu-drop absolute inset-x-0 top-full border-b border-line bg-void sm:hidden"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4 text-sm">
            <Link href="/witness" className="border border-edge px-4 py-3 text-center text-tea">
              be the judge
            </Link>
            {links.map(([href, label]) => (
              <Link key={href} href={href} className="px-1 py-3 text-muted">
                {label}
              </Link>
            ))}
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-line pt-4 text-xs">
              {githubMenu}
              <span className="flex items-center gap-2">
                <ThemeToggle />
                <SoundToggle />
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
