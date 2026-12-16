import type { Metadata } from "next";
import Link from "next/link";
import { BISCUITS, IMMERSION_MM, criticalSoakMm, safeDunkSeconds } from "@/lib/washburn";
import { FAQ, SITE_URL, outbound } from "@/lib/site";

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
    <main className="px-5 pb-24 pt-24">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- our own object, serialised here.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }}
      />

      <article className="mx-auto max-w-3xl">
        <p className="label">Reference</p>
        <h1 className="display mt-2 text-act">The physics of dunking a biscuit</h1>
        <p className="mt-5 text-lede text-muted">
          Every immersion time this site reports is calculated, not looked up.
          This page is the calculation, the sources it rests on, and a plain
          statement of where the derivation stops and the guessing starts.
        </p>

        <h2 className="display mt-14 text-2xl text-tea">Capillary rise: how fast the tea gets in</h2>
        <p className="mt-4 text-sm leading-relaxed">
          A biscuit is a porous solid and tea is a wetting liquid, so the tea
          climbs into the crumb by capillary action. The Washburn equation,
          published by Edward Washburn in <cite>Physical Review</cite> in 1921,
          gives how far the liquid front has travelled after a given time:
        </p>
        <p className="mt-5 border-l-2 border-edge bg-sunk p-4 font-mono text-sm text-steam">
          L(t) = √( γ · D · cos θ · t / 4η )
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          γ is surface tension, D the effective hydraulic pore diameter, θ the
          contact angle of tea on baked crumb, and η dynamic viscosity. The
          square root matters more than anything else on this page: the first
          second of a dunk does far more damage than the fifth.
        </p>
        <p className="mt-4 text-sm leading-relaxed">
          Temperature enters through η. Water&apos;s dynamic viscosity falls from
          about 1.00 mPa·s at 20 °C to roughly 0.28 mPa·s at 100 °C — a factor of
          three and a half — while surface tension falls only from about 72.7 to
          58.9 mN/m. Viscosity is in the denominator and wins, so hotter tea
          wicks faster. That is the whole reason this site has a kettle dial.
        </p>

        <h2 className="display mt-14 text-2xl text-tea">Failure: why it drops off</h2>
        <p className="mt-4 text-sm leading-relaxed">
          A soggy biscuit is not a failed biscuit. Failure is mechanical. The
          soaked portion hangs off the wet/dry boundary as a cantilever, and it
          snaps when its own weight produces a bending moment larger than the
          wet section can carry. Setting the load moment equal to the yield
          moment:
        </p>
        <p className="mt-5 border-l-2 border-edge bg-sunk p-4 font-mono text-sm leading-relaxed text-steam">
          M&nbsp;&nbsp;= ρ · g · w · h · S² / 2
          <br />
          M<sub>y</sub> = σ<sub>wet</sub> · w · h² / 6
          <br />
          ⇒ S<sub>crit</sub> = √( σ<sub>wet</sub> · h / 3ρg )
        </p>
        <p className="mt-4 text-sm leading-relaxed">
          Width <em>w</em> appears on both sides and cancels. This is the
          counter-intuitive result and it is worth stating plainly:{" "}
          <strong className="text-ink">
            a wider biscuit is no safer than a narrow one.
          </strong>{" "}
          Thickness <em>h</em> is the only geometric property that protects you,
          and it enters under a square root, so doubling thickness buys about
          41% more overhang.
        </p>

        <h2 className="display mt-14 text-2xl text-tea">Technique: what Fisher actually prescribed</h2>
        <p className="mt-4 text-sm leading-relaxed">
          Len Fisher, then at the University of Bristol, received the 1999 Ig
          Nobel Prize in Physics &ldquo;for calculating the optimal way to dunk
          a biscuit&rdquo;. The work itself was never published as a paper: it
          was a project funded by a biscuit manufacturer and announced at a
          press conference, and it has never been peer-reviewed. What appeared
          in <cite>Nature</cite> under the title &ldquo;Physics takes the
          biscuit&rdquo; is Fisher&apos;s own column <em>about the resulting
          media circus</em> — in which he notes that the press renamed
          Washburn&apos;s 1921 equation after him, and that exactly one
          journalist checked it before publishing.
        </p>
        <p className="mt-4 text-sm leading-relaxed">
          His prescription was about geometry, not timing: grip the biscuit by
          its edge and enter the tea at a shallow angle, so the lower face wets
          and the upper face stays dry.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          In this model that is simply a smaller immersion depth — around 8 mm
          for the Fisher grip against 22 mm for a flat plunge. That single
          difference is worth roughly an order of magnitude in survival time.
          You aim your own depth on the apparatus; what you do not control is
          whether the hand holds it, which the Apparatus decides at random.
        </p>

        <h2 className="display mt-14 text-2xl text-tea">Ten biscuits at 80 °C</h2>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          Survival time under each doctrine, computed by the same functions the
          live Apparatus runs. Rounded to a tenth of a second, which is already
          more precision than the inputs deserve.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <caption className="sr-only">
              Derived survival time in seconds for ten biscuits dunked in tea at 80 °C
            </caption>
            <thead>
              <tr className="border-b border-edge text-left">
                <th scope="col" className="label py-3">biscuit</th>
                <th scope="col" className="label py-3 text-right">thickness</th>
                <th scope="col" className="label py-3 text-right">safe soak</th>
                <th scope="col" className="label py-3 text-right">Fisher grip</th>
                <th scope="col" className="label py-3 text-right">flat plunge</th>
              </tr>
            </thead>
            <tbody>
              {BISCUITS.map((b) => (
                <tr key={b.id} className="border-b border-line">
                  <th scope="row" className="py-3 pr-4 text-left font-normal text-ink">
                    {b.name}
                  </th>
                  <td className="py-3 text-right text-muted">{b.thicknessMm.toFixed(1)} mm</td>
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

        <h2 className="display mt-14 text-2xl text-tea">What is derived and what is guessed</h2>
        <p className="mt-4 text-sm leading-relaxed">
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
        <ul className="mt-5 space-y-3 text-sm leading-relaxed text-muted">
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
        </ul>

        <h2 className="display mt-14 text-2xl text-tea">Questions</h2>
        <dl className="mt-6 space-y-7">
          {FAQ.map(({ q, a }) => (
            <div key={q}>
              <dt className="text-base text-ink">{q}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted">{a}</dd>
            </div>
          ))}
        </dl>

        <h2 className="display mt-14 text-2xl text-tea">Sources</h2>
        <ul className="mt-5 space-y-2 text-sm text-muted">
          <li>
            Washburn, E. W. &ldquo;The Dynamics of Capillary Flow.&rdquo;{" "}
            <cite>Physical Review</cite> 17, 273 (1921).
          </li>
          <li>
            Fisher, L. &ldquo;Physics takes the biscuit.&rdquo;{" "}
            <cite>Nature</cite> 397, 469 (1999).{" "}
            <a className="underline-draw text-tea" href={outbound("https://www.nature.com/articles/17203", "fisher-nature-column")}>
              nature.com/articles/17203
            </a>
          </li>
          <li>
            1999 Ig Nobel Prize in Physics, awarded to Len Fisher for the physics
            of biscuit dunking.
          </li>
          <li>
            The implementation:{" "}
            <a
              className="underline-draw text-tea"
              href={outbound("https://github.com/himanshu007-creator/the-dunk/blob/main/src/lib/washburn.ts", "washburn-source")}
            >
              src/lib/washburn.ts
            </a>
            , with 15 assertions in <code className="text-steam">washburn.test.ts</code>.
          </li>
        </ul>

        <p className="mt-14 text-sm">
          <Link className="underline-draw text-tea" href="/#the-cup">
            Go and dunk one →
          </Link>
        </p>
      </article>
    </main>
  );
}
