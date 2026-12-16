"use client";

import { useEffect, useState } from "react";

/**
 * Light, dark, or whatever the machine says.
 *
 * Two halves that must agree. The boot script below runs during HTML
 * PARSING, before React exists, and resolves the stored preference to a
 * concrete `data-theme` on <html>. By the time the first pixel is painted
 * the palette is already right, so there is no flash of the wrong sheet.
 * The component then takes over for clicks and for the OS changing its
 * mind while the page is open.
 *
 * The *preference* (system/light/dark) lives in storage; the *resolution*
 * (light/dark) lives in the attribute. That is why the stylesheet needs
 * exactly one selector and not a duplicated token list under a media
 * query.
 *
 * Not next-themes: ~21 months since its last publish, no statement on
 * React 19 or Next 16, and every colour here is already a CSS variable, so
 * none of its theme-mapping features would earn their keep.
 */

const KEY = "the-dunk:theme";
const MQ = "(prefers-color-scheme: dark)";

export type Pref = "system" | "light" | "dark";

/**
 * Inline, synchronous, and deliberately not next/script: `beforeInteractive`
 * does not block paint and is for scripts with a `src`. React does not
 * hoist or dedupe an inline script, so it runs exactly where it is placed —
 * first child of <body>, which this project already relies on for JSON-LD.
 */
const BOOT = `(function(){try{
var p=localStorage.getItem(${JSON.stringify(KEY)})||"system";
var d=p==="dark"||(p==="system"&&matchMedia(${JSON.stringify(MQ)}).matches);
document.documentElement.dataset.theme=d?"dark":"light";
}catch(e){document.documentElement.dataset.theme="light"}})()`;

export function ThemeBoot() {
  return <script dangerouslySetInnerHTML={{ __html: BOOT }} />;
}

function apply(pref: Pref) {
  const dark = pref === "dark" || (pref === "system" && matchMedia(MQ).matches);
  const el = document.documentElement;
  el.dataset.theme = dark ? "dark" : "light";

  // Read the colour back out of the live palette rather than keeping a
  // second copy here. The meta tag cannot use `media` to do this: that
  // follows the OS, not the override, so forcing light on a dark machine
  // would leave a black status bar above a cream page.
  const bg = getComputedStyle(el).getPropertyValue("--color-void").trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
}

const LABEL: Record<Pref, string> = { system: "auto", light: "day", dark: "night" };

export function ThemeToggle() {
  const [pref, setPref] = useState<Pref>("system");

  // Read AFTER mount. Reading storage during render IS the hydration
  // mismatch — the server cannot know what this machine prefers.
  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY) as Pref | null;
      if (stored === "light" || stored === "dark" || stored === "system") setPref(stored);
    } catch {
      /* private mode, or storage refused. The boot script already picked. */
    }
  }, []);

  useEffect(() => {
    apply(pref);
    // The OS can change under us. Only follow it while the reader has not
    // overridden it.
    const mq = matchMedia(MQ);
    const onChange = () => {
      if (pref === "system") apply(pref);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const choose = (p: Pref) => {
    try {
      localStorage.setItem(KEY, p);
    } catch {
      /* the choice still applies for this visit. */
    }
    setPref(p);
  };

  return (
    <fieldset className="flex items-center border border-edge" data-press>
      <legend className="sr-only">Sheet lighting</legend>
      {(["system", "light", "dark"] as const).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => choose(p)}
          aria-pressed={pref === p}
          className={`min-h-7 px-2 py-1 text-[0.6875rem] transition-colors ${
            pref === p ? "bg-tea/10 text-tea" : "text-muted hover:text-ink"
          }`}
        >
          {LABEL[p]}
        </button>
      ))}
    </fieldset>
  );
}
