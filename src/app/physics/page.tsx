import type { Metadata } from "next";
import Link from "next/link";
import {
  BISCUITS,
  IMMERSION_MM,
  criticalSoakMm,
  safeDunkSeconds,
} from "@/lib/washburn";
import { FAQ, SITE_URL, outbound } from "@/lib/site";
import { TWELVE } from "@/lib/twelve";
import { EquationScene, RootTScene, Scene } from "./scenes";

export const metadata: Metadata = {
  title: "The physics of dunking a biscuit",
  description:
    "How long a biscuit survives in tea, derived from the Washburn equation for " +
    "capillary flow and a cantilever bending failure criterion. Includes the " +
    "survival time for ten biscuits at 80 °C, the sources, and what is derived " +
    "rather than measured.",
  alternates: { canonical: "/physics" },
  openGraph: {
    title: "The physics of dunking a biscuit",
    description:
      "Washburn capillary flow plus a cantilever failure criterion, applied to ten " +
      "biscuits. Derived, sourced, and honest about which is which.",
    url: `${SITE_URL}/physics`,
  },
};

const article = {
  "@context": "https://schema.org",
  "@type": "TechArticle",
  headline: "The physics of dunking a biscuit",
  description:
    "A derivation of biscuit survival times in tea from the Washburn equation and a cantilever failure criterion.",
  url: `${SITE_URL}/physics`,
  citation: [
    {
      "@type": "ScholarlyArticle",
      name: "Physics takes the biscuit",
      author: { "@type": "Person", name: "Len Fisher" },
      isPartOf: { "@type": "Periodical", name: "Nature" },
      url: "https://www.nature.com/articles/17203",
    },
    {
      "@type": "ScholarlyArticle",
      name: "The Dynamics of Capillary Flow",
      author: { "@type": "Person", name: "Edward W. Washburn" },
      isPartOf: { "@type": "Periodical", name: "Physical Review" },
      datePublished: "1921",
    },
  ],
};

export default function Physics() {
  return (
    <main className="px-5 pb-24 pt-20">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- our own object, serialised here.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }}
      />

      {/* 1 — COLD OPEN. The failure first, because everybody has had it. */}
      <Scene className="mx-auto max-w-3xl">
        <p className="label" data-rise>
          The physics, and the machine
        </p>
        <h1 className="display mt-2 text-act" data-rise>
          The physics of dunking a biscuit
        </h1>
        <p className="mt-6 text-lede text-muted" data-rise>
          You have felt it. The biscuit goes in whole and comes out in two
          pieces, one of which is now at the bottom of the mug. An estimated{" "}
          <strong className="text-ink">one dunk in five</strong> ends that way.
        </p>
        <p className="mt-4 text-lede text-muted" data-rise>
          It is not bad luck. It is a wetting front, a cantilever and a
          stopwatch, and all three can be calculated. Every immersion time this
          site reports is computed from the equations below — never looked up.
        </p>
      </Scene>

      {/* 2 — THE PRIZE. */}
      <Scene className="mx-auto mt-28 max-w-3xl">
        <p className="label" data-rise>
          Bristol, 1999
        </p>
        <h2 className="display mt-2 text-2xl text-tea" data-rise>
          Somebody already won a prize for this
        </h2>
        <p className="mt-5 text-sm leading-relaxed" data-rise>
          Len Fisher took the 1999 Ig Nobel Prize in Physics{" "}
          <q className="text-ink">
            for calculating the optimal way to dunk a biscuit
          </q>
          . The Ig Nobels honour work that makes you laugh, then makes you
          think; the trophies are worthless and are handed over by genuine Nobel
          laureates.
        </p>
        <p className="mt-4 text-sm leading-relaxed" data-rise>
          Here is the part most retellings leave out.{" "}
          <strong className="text-ink">The work was never published.</strong> It
          was funded by a biscuit manufacturer and announced at a press
          conference, and it has never been peer-reviewed. The piece that ran in{" "}
          <cite>Nature</cite> under the title &ldquo;Physics takes the
          biscuit&rdquo; is Fisher&apos;s own column{" "}
          <em>about the resulting media circus</em>, in which he records two
          lovely details: the press renamed Washburn&apos;s 1921 equation after
          him, and exactly one journalist checked it before publishing.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted" data-rise>
          At the same ceremony, the Literature prize went to the British
          Standards Institution for{" "}
          <strong className="text-ink">BS 6008</strong>, a six-page
          specification for making a cup of tea — milk in first, 65–80 °C,
          brewed six minutes. It is now ISO 3103, and it is still in force.
          There is a British Standard behind the kettle on this site.
        </p>
      </Scene>

      {/* 3 — THE FOUR QUANTITIES. Drawings before symbols. */}
      <Scene className="mx-auto mt-28 max-w-3xl">
        <p className="label" data-rise>
          How the tea gets in
        </p>
        <h2 className="display mt-2 text-2xl text-tea" data-rise>
          A biscuit is a sponge that is pretending not to be
        </h2>
        <p className="mt-5 text-sm leading-relaxed" data-rise>
          Baked crumb is a solid full of pores, and tea is a liquid that wets
          it. Nobody has to push: the tea climbs in by itself, pulled up by its
          own surface, and the rate depends on exactly four things. Watch them
          light up one at a time.
        </p>
      </Scene>

      {/* 4 — PIN ONE. */}
      <div className="mt-16">
        <EquationScene />
      </div>

      {/* 5 — PIN TWO. */}
      <div className="mt-16">
        <RootTScene />
      </div>

      {/* 6 — WHY IT ACTUALLY BREAKS. */}
      <Scene className="mx-auto mt-28 max-w-3xl">
        <p className="label" data-rise>
          Failure
        </p>
        <h2 className="display mt-2 text-2xl text-tea" data-rise>
          A soggy biscuit is not a failed biscuit
        </h2>
        <p className="mt-5 text-sm leading-relaxed" data-rise>
          Failure is mechanical, not culinary. The soaked portion hangs off the
          wet/dry boundary as a cantilever, and it snaps when its own weight
          produces a bending moment larger than the softened section can carry.
          Set the load moment equal to the yield moment and solve:
        </p>
        <p
          data-rise
          role="math"
          aria-label="Load moment equals rho g w h S squared over two. Yield moment equals sigma wet w h squared over six. Therefore critical overhang equals the square root of sigma wet h over three rho g."
          className="mt-5 border-l-2 border-edge bg-sunk p-4 font-mono text-sm leading-relaxed text-steam"
        >
          M&nbsp;&nbsp;= ρ · g · w · h · S² / 2
          <br />M<sub>y</sub> = σ<sub>wet</sub> · w · h² / 6
          <br />⇒ S<sub>crit</sub> = √( σ<sub>wet</sub> · h / 3ρg )
        </p>
        <p className="mt-4 text-sm leading-relaxed" data-rise>
          Width <em>w</em> appears on both sides and cancels, which gives the
          one genuinely surprising result on this page:{" "}
          <strong className="text-ink">
            a wider biscuit is no safer than a narrow one.
          </strong>{" "}
          Thickness <em>h</em> is the only geometry that protects you, and it
          enters under a square root — doubling it buys about 41% more overhang,
          not twice as much.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted" data-rise>
          Fisher&apos;s actual prescription was about geometry rather than
          timing: hold the biscuit by its edge and enter at a shallow angle, so
          the lower face wets while the upper face stays dry. In this model that
          is simply a smaller immersion depth — about 8 mm for the Fisher grip
          against 22 mm for a flat plunge — and it is worth roughly an order of
          magnitude in survival time. On his choice of biscuit he was blunt:{" "}
          <q className="text-ink">science demands chocolate.</q>
        </p>
      </Scene>

      {/* 7 — THE PAYOFF, before the reference material rather than after it. */}
      <Scene className="mx-auto mt-28 max-w-3xl">
        <div
          className="border border-tea/40 bg-tea/5 p-8 text-center"
          data-rise
        >
          <p className="label">Your turn</p>
          <h2 className="display mt-3 text-3xl text-tea">Go and dunk one</h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted">
            Pick a biscuit, judge the tea&apos;s temperature from the steam, aim
            your own depth and lift when your nerve goes. The Apparatus runs
            every equation above on the real numbers — then parks for up to 48
            hours waiting for a stranger to rule on whether it held.
          </p>
          <a
            href="/#the-cup"
            className="mt-7 inline-flex min-h-14 items-center border border-tea px-8 text-sm tracking-widest text-tea transition-all duration-200 hover:-translate-y-0.5 hover:bg-tea/10"
          >
            DUNK ONE →
          </a>
        </div>

        <h2 className="display mt-20 text-2xl text-tea" data-rise>
          Ten biscuits at 80 °C
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted" data-rise>
          Survival time under each doctrine, computed by the same functions the
          live Apparatus runs. Rounded to a tenth of a second, which is already
          more precision than the inputs deserve.
        </p>
        <div className="mt-6 overflow-x-auto" data-rise>
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <caption className="sr-only">
              Derived survival time in seconds for ten biscuits dunked in tea at
              80 °C
            </caption>
            <thead>
              <tr className="border-b border-edge text-left">
                <th scope="col" className="label py-3">
                  biscuit
                </th>
                <th scope="col" className="label py-3 text-right">
                  thickness
                </th>
                <th scope="col" className="label py-3 text-right">
                  safe soak
                </th>
                <th scope="col" className="label py-3 text-right">
                  Fisher grip
                </th>
                <th scope="col" className="label py-3 text-right">
                  flat plunge
                </th>
              </tr>
            </thead>
            <tbody>
              {BISCUITS.map((b) => (
                <tr key={b.id} className="border-b border-line">
                  <th
                    scope="row"
                    className="py-3 pr-4 text-left font-normal text-ink"
                  >
                    {b.name}
                  </th>
                  <td className="py-3 text-right text-muted">
                    {b.thicknessMm.toFixed(1)} mm
                  </td>
                  <td className="py-3 text-right text-muted">
                    {criticalSoakMm(b).toFixed(1)} mm
                  </td>
                  <td className="py-3 text-right text-survived">
                    {safeDunkSeconds(b, 80, IMMERSION_MM.fisher).toFixed(1)} s
                  </td>
                  <td className="py-3 text-right text-lost">
                    {safeDunkSeconds(b, 80, IMMERSION_MM.plunge).toFixed(1)} s
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Scene>

      {/* 8 — ACT TWO: the machine, then the honesty, then the sources. */}
      <Scene className="mx-auto mt-28 max-w-3xl">
        <p className="label" data-rise>
          Act two
        </p>
        <h2 className="display mt-2 text-2xl text-tea" data-rise>
          Twelve primitives to soak one biscuit
        </h2>
        <p className="mt-5 text-sm leading-relaxed" data-rise>
          Everything above could be a pure function. Instead it is a durable
          workflow on{" "}
          <a
            className="underline-draw text-tea"
            href={outbound("https://www.inngest.com", "act-two-intro")}
          >
            Inngest
          </a>
          , built for their 12 Days of Workflows build-a-thon, which asked for
          one gloriously overengineered workflow that does something really
          simple. This is the manifest: every rung, its real configuration, and
          the page that documents it.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted" data-rise>
          The one genuinely hard thing here is not in the list. A run parks at{" "}
          <code className="text-steam">step.waitForEvent</code> for up to 48
          hours waiting for a stranger to rule on your biscuit, survives
          deployments while it waits, and costs nothing while parked. That is
          the whole reason to reach for a workflow engine rather than a cron job
          and a column named <code className="text-steam">status</code>.
        </p>

        <ol className="mt-8 space-y-px bg-line" data-rise>
          {TWELVE.map((r) => (
            <li
              key={r.day}
              className="bg-void px-4 py-3 sm:flex sm:items-baseline sm:gap-4"
            >
              <a
                className="underline-draw shrink-0 font-mono text-sm text-tea sm:w-52"
                href={r.doc}
              >
                {r.primitive}
              </a>
              <span className="mt-1 block text-xs leading-relaxed text-muted sm:mt-0">
                {r.gag}
                <span className="mt-1 block font-mono text-[0.68rem] text-steam/70">
                  {r.config} · {r.file}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <h2 className="display mt-20 text-2xl text-tea" data-rise>
          What is derived and what is guessed
        </h2>
        <p className="mt-4 text-sm leading-relaxed" data-rise>
          This matters more than the numbers, so it gets its own heading.{" "}
          <strong className="text-ink">
            No peer-reviewed source states an optimal dunk time in seconds.
          </strong>{" "}
          Figures of that kind circulate widely — three and a half to five
          seconds, attributed to Fisher — but they trace back to a
          manufacturer-funded project that was never published and to a column
          about that project. Every time on this site is computed from the
          equations above, not quoted.
        </p>
        <ul
          className="mt-5 space-y-3 text-sm leading-relaxed text-muted"
          data-rise
        >
          <li>
            <strong className="text-ink">Sound:</strong> the Washburn equation
            itself, the cancellation of width in the cantilever criterion, the
            viscosity and surface-tension values for water, and the direction of
            every effect — hotter is worse, thicker is better, a coating helps.
          </li>
          <li>
            <strong className="text-ink">Estimated:</strong> each biscuit&apos;s
            pore diameter, soaked flexural strength and the contact angle of tea
            on crumb. These are plausible values chosen to rank the biscuits
            sensibly, not laboratory measurements. Nobody has published a pore
            census of a Hobnob.
          </li>
          <li>
            <strong className="text-ink">Simplified:</strong> water properties
            are interpolated linearly over a seven-point table rather than from
            the IAPWS correlations — under a percent of error across 20–100 °C,
            far below the uncertainty in the crumb. Tea is treated as water;
            milk and sugar are ignored.
          </li>
          <li>
            <strong className="text-ink">Unverifiable:</strong> the claim that
            dunking releases ten times the flavour. It is everywhere, it is
            attributed to a flavour house, and following the citations leads in
            a circle with no primary source at the end of it. The Apparatus
            repeats it and says so.
          </li>
        </ul>

        <h2 className="display mt-20 text-2xl text-tea" data-rise>
          Questions
        </h2>
        <dl className="mt-6 space-y-7" data-rise>
          {FAQ.map(({ q, a }) => (
            <div key={q}>
              <dt className="text-base text-ink">{q}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted">{a}</dd>
            </div>
          ))}
        </dl>

        <h2 className="display mt-20 text-2xl text-tea" data-rise>
          Sources
        </h2>
        <ul className="mt-5 space-y-2 text-sm text-muted" data-rise>
          <li>
            Washburn, E. W. &ldquo;The Dynamics of Capillary Flow.&rdquo;{" "}
            <cite>Physical Review</cite> 17, 273 (1921).
          </li>
          <li>
            Fisher, L. &ldquo;Physics takes the biscuit.&rdquo;{" "}
            <cite>Nature</cite> 397, 469 (1999) — a Comment column, not the
            study.{" "}
            <a
              className="underline-draw text-tea"
              href={outbound(
                "https://www.nature.com/articles/17203",
                "fisher-nature-column",
              )}
            >
              nature.com/articles/17203
            </a>
          </li>
          <li>
            1999 Ig Nobel Prize in Physics (Fisher, dunking) and in Literature
            (the British Standards Institution, BS 6008).{" "}
            <a
              className="underline-draw text-tea"
              href={outbound(
                "https://improbable.com/ig/winners/",
                "ig-nobel-winners",
              )}
            >
              improbable.com
            </a>
          </li>
          <li>
            BS 6008:1980, &ldquo;Method for preparation of a liquor of tea
            &hellip;&rdquo;, now ISO 3103. Cited by designation only: iso.org
            serves a 403 to anything that is not a browser, so there is no link
            here we could promise would work.
          </li>
          <li>
            The implementation:{" "}
            <a
              className="underline-draw text-tea"
              href={outbound(
                "https://github.com/himanshu007-creator/the-dunk/blob/main/src/lib/washburn.ts",
                "washburn-source",
              )}
            >
              src/lib/washburn.ts
            </a>
            , with 15 assertions in{" "}
            <code className="text-steam">washburn.test.ts</code>.
          </li>
          <li>
            Built on{" "}
            <a
              className="underline-draw text-tea"
              href={outbound(
                "https://www.inngest.com/docs",
                "sources-inngest-docs",
              )}
            >
              Inngest
            </a>
            . Their documentation is unusually good, and all twelve links above
            point into it.
          </li>
        </ul>
      </Scene>
    </main>
  );
}
