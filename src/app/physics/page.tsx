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
import { Disclosure } from "@/components/disclosure";
import { Bench } from "./bench";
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
    <main className="pb-24 pt-20">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- our own object, serialised here.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }}
      />

      {/* The instrument first. Everything under it explains a number; this
          one produces them, and a reader who drags it for ten seconds has
          already learnt what the next thousand words would have told them. */}
      <Scene className="sheet">
        <p className="label" data-rise>
          The physics, and the machine
        </p>
        <h1 className="display d-act mt-1 text-act" data-rise>
          How long have you got?
        </h1>
        <p className="mt-4 text-lede text-muted" data-rise>
          About one dunk in five ends with half a biscuit at the bottom of the
          mug. It is not luck. It is a wetting front, a cantilever and a
          stopwatch, and all three can be calculated.
        </p>

        <div className="wide mt-8" data-rise>
          <Bench />
        </div>
      </Scene>

      {/* The one result worth stopping on. */}
      <Scene className="sheet mt-16">
        <h2 className="display d-sub text-sub text-tea" data-rise>
          A wider biscuit is no safer
        </h2>
        <p className="mt-4" data-rise>
          Set the bending load equal to what the softened section can carry and
          the biscuit&apos;s width cancels out of both sides. Only thickness
          protects you, and it enters under a square root: double it and you buy
          about 41% more overhang, not twice as much.
        </p>
        <p className="mt-4 text-muted" data-rise>
          Which is why Fisher&apos;s advice was about geometry, not timing. Hold
          it by the edge, enter at a shallow angle, wet the lower face only.
          That is just a smaller immersion depth — try 8 mm against 22 mm on the
          bench above — and it is worth roughly an order of magnitude.
        </p>
        <aside className="margin mt-4">
          Every immersion time on this site is computed from these equations.
          None of it is looked up, and no peer-reviewed source states an optimal
          dunk time in seconds.
        </aside>
      </Scene>

      {/* The payoff, before the reference material rather than after it. */}
      <Scene className="sheet mt-16">
        <div className="wide border border-tea/40 bg-tea/5 p-8 text-center" data-rise>
          <p className="label">Your turn</p>
          <h2 className="display d-sub mt-2 text-sub text-tea">Go and dunk one</h2>
          <p className="mx-auto mt-3 max-w-md text-muted">
            A real biscuit, chosen for you, judged by a stranger, ruled on by
            the equations above.
          </p>
          <Link
            href="/play"
            className="label mt-6 inline-flex min-h-14 items-center border border-tea px-8 !text-base !text-tea transition-all duration-200 hover:-translate-y-0.5 hover:bg-tea/10"
          >
            Dunk one →
          </Link>
        </div>
      </Scene>

      {/* Everything else: still here, still in the HTML, one door away.
          Native <details>, so it is crawlable, find-in-page searchable and
          works with no JavaScript at all. */}
      <Scene className="sheet mt-16">
        <p className="label" data-rise>
          The rest of it
        </p>
        <h2 className="display d-sub mt-1 text-sub" data-rise>
          Where this comes from
        </h2>

        <div className="wide mt-6 space-y-3">
          <Disclosure
            summary="Somebody already won a prize for this"
            hint="Bristol, 1999: an Ig Nobel, a study that was never published, and a British Standard for making tea."
          >
            <p>
              Len Fisher took the 1999 Ig Nobel Prize in Physics{" "}
              <q className="text-ink">
                for calculating the optimal way to dunk a biscuit
              </q>
              . The Ig Nobels honour work that makes you laugh, then makes you
              think; the trophies are worthless and are handed over by genuine
              Nobel laureates.
            </p>
            <p className="mt-4">
              Here is the part most retellings leave out.{" "}
              <strong className="text-ink">The work was never published.</strong>{" "}
              It was funded by a biscuit manufacturer and announced at a press
              conference, and it has never been peer-reviewed. The piece that ran
              in <cite>Nature</cite> under the title &ldquo;Physics takes the
              biscuit&rdquo; is Fisher&apos;s own column{" "}
              <em>about the resulting media circus</em>, in which he records two
              lovely details: the press renamed Washburn&apos;s 1921 equation
              after him, and exactly one journalist checked it before publishing.
            </p>
            <p className="mt-4 text-muted">
              At the same ceremony, the Literature prize went to the British
              Standards Institution for{" "}
              <strong className="text-ink">BS 6008</strong>, a six-page
              specification for making a cup of tea: milk in first, 65–80 °C,
              brewed six minutes. It is now ISO 3103, and it is still in force.
              There is a British Standard behind the kettle on this site.
            </p>
          </Disclosure>

          <Disclosure
            summary="How the tea actually gets in"
            hint="The Washburn equation, its four quantities, and why the clock runs on the square root of time."
          >
            <p>
              Baked crumb is a solid full of pores, and tea is a liquid that wets
              it. Nobody has to push: the tea climbs in by itself, pulled by its
              own surface, and the rate depends on exactly four things.
            </p>
            <div className="mt-6">
              <EquationScene />
            </div>
            <div className="mt-6">
              <RootTScene />
            </div>
          </Disclosure>

          <Disclosure
            summary="Why it breaks, in full"
            hint="A soggy biscuit is not a failed biscuit. Failure is mechanical, and here is the criterion."
          >
            <p>
              The soaked portion hangs off the wet/dry boundary as a cantilever,
              and it snaps when its own weight produces a bending moment larger
              than the softened section can carry. Set the load moment equal to
              the yield moment and solve:
            </p>
            <p
              role="math"
              aria-label="Load moment equals rho g w h S squared over two. Yield moment equals sigma wet w h squared over six. Therefore critical overhang equals the square root of sigma wet h over three rho g."
              className="mt-5 border-l-2 border-edge bg-sunk p-4 font-mono text-sm leading-relaxed text-steam"
            >
              M&nbsp;&nbsp;= ρ · g · w · h · S² / 2
              <br />M<sub>y</sub> = σ<sub>wet</sub> · w · h² / 6
              <br />→ S<sub>crit</sub> = √( σ<sub>wet</sub> · h / 3ρg )
            </p>
            <p className="mt-4 text-muted">
              Width <em>w</em> appears on both sides and cancels. On his choice
              of biscuit Fisher was blunt:{" "}
              <q className="text-ink">science demands chocolate.</q>
            </p>
          </Disclosure>

          <Disclosure
            summary="Ten biscuits at 80 °C"
            hint="Survival time under each doctrine, computed by the same functions the live Apparatus runs."
          >
            <p className="text-muted">
              Rounded to a tenth of a second, which is already more precision
              than the inputs deserve.
            </p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <caption className="sr-only">
                  Derived survival time in seconds for ten biscuits dunked in tea
                  at 80 °C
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
                      <td className="tnum py-3 text-right text-muted">
                        {b.thicknessMm.toFixed(1)} mm
                      </td>
                      <td className="tnum py-3 text-right text-muted">
                        {criticalSoakMm(b).toFixed(1)} mm
                      </td>
                      <td className="tnum py-3 text-right text-survived">
                        {safeDunkSeconds(b, 80, IMMERSION_MM.fisher).toFixed(1)} s
                      </td>
                      <td className="tnum py-3 text-right text-lost">
                        {safeDunkSeconds(b, 80, IMMERSION_MM.plunge).toFixed(1)} s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Disclosure>

          <Disclosure
            summary="Twelve primitives to soak one biscuit"
            hint="All twelve Inngest primitives, the configuration each one runs, and the page that documents it."
          >
            <p>
              Everything above could be a pure function. Instead it is a durable
              workflow on{" "}
              <a
                className="underline-draw text-tea"
                href={outbound("https://www.inngest.com", "act-two-intro")}
              >
                Inngest
              </a>
              , built for their 12 Days of Workflows build-a-thon, which asked
              for one gloriously overengineered workflow that does something
              really simple.
            </p>
            <p className="mt-4 text-muted">
              The one genuinely hard thing is not in the list. A run parks at{" "}
              <code className="text-steam">step.waitForEvent</code> for up to 48
              hours waiting for a stranger to rule on your biscuit, survives
              deployments while it waits, and costs nothing while parked. That is
              the whole reason to reach for a workflow engine rather than a cron
              job and a column named <code className="text-steam">status</code>.
            </p>
            <ol className="mt-6 space-y-px bg-line">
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
                    <span className="mt-1 block font-mono text-[0.68rem] text-steam">
                      {r.config} · {r.file}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Disclosure>

          <Disclosure
            summary="What is derived and what is guessed"
            hint="This matters more than the numbers do. Four categories, honestly labelled."
          >
            <p>
              <strong className="text-ink">
                No peer-reviewed source states an optimal dunk time in seconds.
              </strong>{" "}
              Figures of that kind circulate widely — three and a half to five
              seconds, attributed to Fisher. They trace back to a
              manufacturer-funded project that was never published and to a
              column about that project. Every time on this site is computed, not
              quoted.
            </p>
            <ul className="mt-5 space-y-3 text-muted">
              <li>
                <strong className="text-ink">Sound:</strong> the Washburn
                equation itself, the cancellation of width in the cantilever
                criterion, the viscosity and surface-tension values for water,
                and the direction of every effect: hotter is worse, thicker is
                better, a coating helps.
              </li>
              <li>
                <strong className="text-ink">Estimated:</strong> each
                biscuit&apos;s pore diameter, soaked flexural strength and the
                contact angle of tea on crumb. These are plausible values chosen
                to rank the biscuits sensibly, not laboratory measurements.
                Nobody has published a pore census of a Hobnob.
              </li>
              <li>
                <strong className="text-ink">Simplified:</strong> water
                properties are interpolated linearly over a seven-point table
                rather than from the IAPWS correlations, under a percent of error
                across 20–100 °C, far below the uncertainty in the crumb. Tea is
                treated as water; milk and sugar are ignored.
              </li>
              <li>
                <strong className="text-ink">Unverifiable:</strong> the claim
                that dunking releases ten times the flavour. It is everywhere, it
                is attributed to a flavour house, and following the citations
                leads in a circle with no primary source at the end of it. The
                Apparatus repeats it and says so.
              </li>
            </ul>
          </Disclosure>

          <Disclosure summary="Questions" hint="The ones people actually ask.">
            <dl className="space-y-7">
              {FAQ.map(({ q, a }) => (
                <div key={q}>
                  <dt className="text-base text-ink">{q}</dt>
                  <dd className="mt-2 text-muted">{a}</dd>
                </div>
              ))}
            </dl>
          </Disclosure>

          <Disclosure summary="Sources" hint="Washburn 1921, Fisher 1999, BS 6008, and the code itself.">
            <ul className="space-y-2 text-muted">
              <li>
                Washburn, E. W. &ldquo;The Dynamics of Capillary Flow.&rdquo;{" "}
                <cite>Physical Review</cite> 17, 273 (1921).
              </li>
              <li>
                Fisher, L. &ldquo;Physics takes the biscuit.&rdquo;{" "}
                <cite>Nature</cite> 397, 469 (1999), a Comment column and not the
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
                1999 Ig Nobel Prize in Physics (Fisher, dunking) and in
                Literature (the British Standards Institution, BS 6008).{" "}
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
                &hellip;&rdquo;, now ISO 3103. Cited by designation only:
                iso.org serves a 403 to anything that is not a browser, so there
                is no link here we could promise would work.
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
                . Their documentation is unusually good, and all twelve links
                above point into it.
              </li>
            </ul>
          </Disclosure>
        </div>
      </Scene>
    </main>
  );
}
