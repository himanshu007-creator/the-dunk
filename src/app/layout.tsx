import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { GitHubLink, StarCount } from "@/components/github-link";
import { Interactions } from "@/components/interactions";
import { SoundToggle } from "@/components/sound-toggle";
import { Splash } from "@/components/splash";
import { ThemeBoot, ThemeToggle } from "@/components/theme";
import type { Metadata, Viewport } from "next";
import { Fraunces, Martian_Mono } from "next/font/google";
import localFont from "next/font/local";
import Link from "next/link";
import "./globals.css";
import { DESCRIPTION, FAQ, KEYWORDS, SITE_NAME, SITE_URL, TAGLINE, outbound } from "@/lib/site";

// Display. SOFT and WONK are the whole reason for this face: WONK substitutes
// splayed-leg R and flared y ("old style gone wrong"), SOFT runs from razor
// terminals to ink-bled blobs. next/font ships wght ONLY unless axes are named.
// opsz is deliberately omitted: it costs 58.8 KB and we letterspace by hand.
const display = Fraunces({
  subsets: ["latin"],
  axes: ["SOFT", "WONK"],
  variable: "--font-fraunces",
  display: "swap",
});

// Data, readouts, the ledger. Never prose: a 0.75em advance means a 40-char
// field needs 40ch = 30rem, so fixed widths cannot be shared with the text face.
const mono = Martian_Mono({
  subsets: ["latin"],
  variable: "--font-martian",
  display: "swap",
});

// Text. Self-hosted because Google's CDN serves Literata with a GSUB table
// containing only `frac pnum tnum` — smcp, c2sc and onum are stripped. This
// subset carries all of them plus Greek and maths in 87 KB against the CDN's
// 174 KB, and opsz is instanced to 14 so only wght varies.
const text = localFont({
  src: "./fonts/literata-subset.woff2",
  variable: "--font-literata",
  display: "swap",
  weight: "200 900",
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME}: ${TAGLINE}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  keywords: KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: "Himanshu" }],
  creator: "Himanshu",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME}: ${TAGLINE}`,
    description: DESCRIPTION,
    url: SITE_URL,
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME}: ${TAGLINE}`,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  category: "science",
};

export const viewport: Viewport = {
  // One plain value, not a media array: `media` follows the OS rather than
  // the reader's override. ThemeToggle rewrites it from the live palette.
  themeColor: "#efe7d6",
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Structured data. WebSite and SoftwareApplication describe the thing; FAQPage
 * carries answers an engine can lift directly. The same questions appear as
 * prose on /physics, because a schema blob alone is weak evidence.
 */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DESCRIPTION,
      inLanguage: "en-GB",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: "EntertainmentApplication",
      operatingSystem: "Any",
      description: DESCRIPTION,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      citation: {
        "@type": "ScholarlyArticle",
        name: "Physics takes the biscuit",
        author: { "@type": "Person", name: "Len Fisher" },
        isPartOf: { "@type": "Periodical", name: "Nature" },
        url: "https://www.nature.com/articles/17203",
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: FAQ.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};

// "be the judge" already goes to /witness; two links to one page in a single
// bar reads as unconsidered.
const NAV = [
  ["/physics", "the physics"],
] as const;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" suppressHydrationWarning className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <body className="min-h-dvh antialiased">
        <ThemeBoot />
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger -- our own object, serialised here.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-edge focus:bg-panel focus:px-4 focus:py-2 focus:text-sm"
        >
          Skip to content
        </a>

        <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-void/80 backdrop-blur-md">
          <div
            className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3"
            style={{ paddingLeft: "max(1.25rem, env(safe-area-inset-left))", paddingRight: "max(1.25rem, env(safe-area-inset-right))" }}
          >
            <Link href="/" className="display text-lg tracking-tight text-tea">
              The Dunk
            </Link>

            <nav className="flex items-center gap-3 text-xs sm:gap-5">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="underline-draw hidden text-muted hover:text-ink sm:inline">
                  {label}
                </Link>
              ))}
              {/* Both doors, from any page, at any scroll position.
                  Judging is half the audience and an unjudged dunk is a dead
                  dunk, so the bench cannot be something you have to go
                  looking for — on a short phone the hero has room for the
                  cup and one button, and this is where the other one goes. */}
              <Link
                href="/witness"
                className="border border-edge px-3 py-1.5 text-muted transition-colors hover:border-tea hover:text-tea"
              >
                be the judge
              </Link>
              <Link
                href="/play"
                className="border border-edge px-3 py-1.5 text-tea transition-colors hover:border-tea hover:bg-tea/10"
              >
                dunk one
              </Link>
              {/* The source, since the rules require it public and half the
                  people who like this will want to read it. The count streams
                  in behind its own boundary -- the header must not wait on
                  github.com, and if that request never lands the link is
                  simply a link. */}
              <GitHubLink
                count={
                  <Suspense fallback={null}>
                    <StarCount />
                  </Suspense>
                }
              />
              {/* The way back in for anyone who dismissed the splash quietly,
                  and the way out for anyone who did not. */}
              <ThemeToggle />
              <SoundToggle />
            </nav>
          </div>
        </header>

        <div id="main">{children}</div>

        <footer className="border-t border-line px-5 py-10 text-xs text-muted">
          <div className="mx-auto max-w-3xl space-y-3">
            <p>
              Immersion times derive from the Washburn equation for capillary flow in
              porous media, after Len Fisher&apos;s 1999 Ig Nobel Prize in Physics for
              the dunking of biscuits. The machine is allowed to be absurd. It is not
              allowed to be wrong.
            </p>
            <p>
              Built for Inngest&apos;s 12 Days of [weird] Workflows ·{" "}
              <a
                className="underline-draw text-tea"
                href={outbound("https://github.com/himanshu007-creator/the-dunk", "footer-source")}
              >
                source
              </a>{" "}
              ·{" "}
              <Link className="underline-draw text-tea" href="/physics">
                the physics, in full
              </Link>
            </p>
          </div>
        </footer>
        <Interactions />
        <Splash />
        {/*
          Vercel Analytics and Speed Insights.

          Last, and after the splash, because both inject a script tag and
          neither should sit between the page and the first thing a visitor
          sees. The /next entrypoints are the App Router builds: they read the
          route from next/navigation, so a dunk is reported as /dunk/[id]
          rather than as hundreds of one-off URLs.

          Both no-op off Vercel, so local development stays quiet.
        */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
