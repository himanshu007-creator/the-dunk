/**
 * One source of truth for everything a crawler, a social card or an answer
 * engine reads. Imported by the layout, the sitemap, robots, the manifest and
 * the OG images, so none of them can drift from the others.
 */

/**
 * Where this copy of the site lives.
 *
 * An explicit NEXT_PUBLIC_SITE_URL wins. Failing that Vercel injects the
 * production domain at build time, and VERCEL_URL names the current preview,
 * so a preview deployment labels its own links honestly instead of claiming
 * to be production. The literal is only the local-development fallback.
 */
const DEPLOY_HOST =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://the-dunk.vercel.app");

export const SITE_URL = DEPLOY_HOST.replace(/\/$/, "");

/** The bare host, for analytics parameters that want a source name. */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");

/** Whose entry this is. Used to attribute outbound documentation links. */
export const AUTHOR_HANDLE = "himanshu007-creator";

/** The entry's source. The rules require it to be public, so it is. */
export const REPO_SLUG = `${AUTHOR_HANDLE}/the-dunk`;
export const REPO_URL = `https://github.com/${REPO_SLUG}`;

/**
 * Every link that leaves this site, tagged so whoever receives the traffic
 * can see where it came from.
 *
 * One builder rather than a hardcoded query string per link: the source is
 * read from the deployment, so a preview build does not claim to be the
 * production site, and `term` is the only thing a call site has to think
 * about. Already-tagged URLs are left alone, and an existing query string is
 * preserved rather than clobbered.
 *
 * This was `ref()` inside src/lib/twelve.ts and only ever tagged Inngest's
 * documentation. The story page links to Nature, Crossref, the Ig Nobel and
 * a British Standard, all of which deserve the same treatment.
 */
export function outbound(url: string, term: string): string {
  const u = new URL(url);
  if (u.searchParams.has("utm_source")) return u.toString();
  u.searchParams.set("utm_source", SITE_HOST);
  u.searchParams.set("utm_medium", "referral");
  u.searchParams.set("utm_campaign", "12-days-of-workflows");
  u.searchParams.set("utm_content", AUTHOR_HANDLE);
  u.searchParams.set("utm_term", term);
  return u.toString();
}

/** An Inngest documentation page, by path below /docs. */
export const inngestDoc = (path: string, term: string) =>
  outbound(`https://www.inngest.com/docs/${path}`, term);

export const SITE_NAME = "THE DUNK";

export const TAGLINE = "One biscuit. Twelve primitives. No second chances.";

export const DESCRIPTION =
  "Dunk a biscuit in tea, over-engineered through all twelve Inngest durable " +
  "workflow primitives. Immersion times are derived from the Washburn equation " +
  "for capillary flow in porous media, after Len Fisher's Ig Nobel-winning work " +
  "on biscuit dunking. A stranger rules on whether your biscuit survived, and " +
  "the physics decides whether the stranger was right.";

export const KEYWORDS = [
  "biscuit dunking physics",
  "Washburn equation",
  "Len Fisher Ig Nobel biscuit",
  "how long can you dunk a digestive",
  "Inngest",
  "durable workflows",
  "step functions",
  "12 days of workflows",
];

/**
 * Questions people genuinely ask an answer engine, with answers this site can
 * actually stand behind. Rendered as FAQPage JSON-LD and as prose on /physics,
 * because an engine will quote prose it can see far sooner than a schema blob.
 */
export const FAQ: { q: string; a: string }[] = [
  {
    q: "How long can you dunk a digestive biscuit in tea?",
    a:
      "There is no single published figure. This site derives it: a plain Digestive " +
      "at 80 °C survives roughly 5.2 seconds using Len Fisher's shallow edge-grip " +
      "technique, and under one second if plunged flat. The number comes from the " +
      "Washburn equation for capillary rise combined with a cantilever bending " +
      "failure criterion, not from any source that states a time directly.",
  },
  {
    q: "What is the Washburn equation and what does it have to do with biscuits?",
    a:
      "The Washburn equation describes how a liquid wicks into a porous solid by " +
      "capillary action: the distance travelled grows with the square root of time, " +
      "L = sqrt(gamma * D * cos(theta) * t / (4 * eta)). A biscuit is a porous solid " +
      "and tea is a liquid, so the same equation predicts how far the tea has soaked " +
      "into the crumb after a given number of seconds.",
  },
  {
    q: "Who won the Ig Nobel Prize for dunking biscuits?",
    a:
      "Len Fisher, a physicist at the University of Bristol, received the 1999 Ig " +
      "Nobel Prize in Physics for calculating the optimal way to dunk a biscuit. The " +
      "work was published in Nature under the title 'Physics takes the biscuit'. He " +
      "prescribed gripping the biscuit by its edge and entering at a shallow angle so " +
      "that only the lower face wets.",
  },
  {
    q: "Does a thicker biscuit survive dunking better than a wider one?",
    a:
      "Thickness helps; width does not. In the cantilever model the biscuit's width " +
      "cancels out of the failure criterion entirely, appearing in both the bending " +
      "load and the section modulus, so a wider biscuit is no safer. Thickness is the " +
      "only geometric property that protects you.",
  },
  {
    q: "Why does hotter tea ruin a biscuit faster?",
    a:
      "Hotter water is less viscous. Dynamic viscosity falls from about 1.0 mPa·s at " +
      "20 °C to roughly 0.28 mPa·s at 100 °C, and viscosity sits in the denominator of " +
      "the Washburn equation, so thinner tea wicks into the crumb faster. The fall in " +
      "surface tension works the other way but is far weaker, so the net effect is that " +
      "hot tea is more dangerous.",
  },
];

export const ROUTES = ["/", "/play", "/witness", "/physics"] as const;
