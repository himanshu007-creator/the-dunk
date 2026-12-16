import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "THE DUNK — one biscuit, twelve primitives, no second chances",
  description:
    "Dunking a biscuit in tea, over-engineered through all twelve Inngest primitives and Len Fisher's Ig Nobel-winning dunk physics.",
};

const NAV = [
  ["/", "the cup"],
  ["/witness", "review bench"],
] as const;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <header className="hr sticky top-0 z-20 border-b bg-void/85 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
            <Link href="/" className="text-sm tracking-[0.28em] text-tea">
              THE DUNK
            </Link>
            <nav className="flex gap-4 text-xs text-muted">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-ink">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        {children}
        <footer className="hr mx-auto mt-20 max-w-5xl border-t px-5 py-8 text-xs text-muted">
          <p>
            Immersion times derive from the Washburn equation for capillary flow in porous
            media, after Len Fisher&apos;s 1999 Ig Nobel Prize in Physics for the dunking of
            biscuits. The machine is allowed to be absurd. It is not allowed to be wrong.
          </p>
          <p className="mt-3">
            Built for Inngest&apos;s 12 Days of [weird] Workflows ·{" "}
            <a
              className="text-tea hover:underline"
              href="https://github.com/himanshu007-creator/the-dunk"
            >
              source
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
