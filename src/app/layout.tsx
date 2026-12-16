import { SoundToggle } from "@/components/sound-toggle";
import { Splash } from "@/components/splash";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { DESCRIPTION, FAQ, KEYWORDS, SITE_NAME, SITE_URL, TAGLINE, outbound } from "@/lib/site";

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${TAGLINE}`,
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
    title: `${SITE_NAME} — ${TAGLINE}`,
    description: DESCRIPTION,
    url: SITE_URL,
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — ${TAGLINE}`,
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
  themeColor: "#0a0806",
  colorScheme: "dark",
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

const NAV = [
  ["/witness", "review bench"],
  ["/physics", "the physics"],
] as const;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${display.variable} ${mono.variable}`}>
      <body className="min-h-dvh antialiased">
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
              {/* The way back in for anyone who dismissed the splash quietly,
                  and the way out for anyone who did not. */}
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
        <Splash />
      </body>
    </html>
  );
}
