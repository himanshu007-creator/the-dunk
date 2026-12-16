/**
 * Turn a dunk into a picture you can send to somebody.
 *
 * The cup on screen is already an SVG, so the certificate reuses that exact
 * artwork rather than redrawing it: whatever colour and text the dunker chose
 * is what ends up in the file. The SVG is rasterised onto a canvas and all the
 * wording is drawn on the canvas afterwards, which sidesteps the usual trap —
 * a serialised SVG has no access to the page's webfonts or CSS variables, so
 * text left inside it would render in a fallback face or vanish.
 */

const SIZE = 1080;

const PALETTE = {
  void: "#efe7d6",
  ink: "#1c1814",
  muted: "#5c5345",
  tea: "#6f4512",
  survived: "#396130",
  lost: "#a8321e",
};

/**
 * next/font rewrites every family to a generated name (__Fraunces_a1b2c3),
 * so a literal "Fraunces" here would silently fall back to Georgia and the
 * certificate would stop matching the site. Read the resolved value off the
 * document instead, with a plain fallback for the server and for tests.
 */
function familyFrom(token: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return v || fallback;
}

const MONO = familyFrom("--font-mono", "ui-monospace, Menlo, monospace");
const SERIF = familyFrom("--font-display", "Georgia, serif");

export type CertificateInput = {
  svg: SVGSVGElement;
  biscuitName: string;
  tempC: number;
  seconds: number | null;
  depthMm: number | null;
  survived: boolean | null;
  soakedMm: number | null;
  criticalMm: number | null;
  reviewerWasWrong: boolean;
};

/** Rasterise an SVG element, with its fonts made concrete first. */
async function svgToImage(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement;

  // CSS custom properties do not survive serialisation, so any font-family
  // referencing one has to be replaced with a real stack before we detach it.
  clone.querySelectorAll("text").forEach((node) => {
    const family = node.getAttribute("font-family");
    if (!family || family.includes("var(")) node.setAttribute("font-family", MONO);
  });
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  const markup = new XMLSerializer().serializeToString(clone);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The cup could not be rasterised."));
    img.src = url;
  });
}

/** Draw text, wrapping on spaces, and report the y it finished at. */
function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(" ");
  let line = "";
  let cursor = y;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      cursor += lineHeight;
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) {
    ctx.fillText(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

export async function buildCertificate(input: CertificateInput): Promise<string> {
  // Without this the canvas falls back to a system face for the first render.
  if (document.fonts?.ready) await document.fonts.ready;

  const img = await svgToImage(input.svg);

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser would not give us a canvas.");

  const accent =
    input.survived === null ? PALETTE.tea : input.survived ? PALETTE.survived : PALETTE.lost;

  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, SIZE - 14, SIZE - 14);

  ctx.textAlign = "center";

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `26px ${MONO}`;
  ctx.fillText("THE DUNK · CERTIFICATE OF IMMERSION", SIZE / 2, 86);

  // The cup, at its own aspect ratio, centred.
  const cupH = 420;
  const cupW = cupH * (img.width / img.height || 320 / 330);
  ctx.drawImage(img, (SIZE - cupW) / 2, 120, cupW, cupH);

  const headline =
    input.survived === null
      ? "STILL IN THE TEA"
      : input.survived
        ? "IT HELD"
        : "IT BROKE";

  ctx.fillStyle = accent;
  ctx.font = `110px ${SERIF}`;
  ctx.fillText(headline, SIZE / 2, 660);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = `30px ${MONO}`;
  let y = wrap(
    ctx,
    `${input.biscuitName} · ${input.tempC.toFixed(0)} °C · ` +
      `${input.seconds != null ? `${input.seconds.toFixed(1)} s` : "—"} · ` +
      `${input.depthMm != null ? `${input.depthMm.toFixed(0)} mm deep` : "—"}`,
    SIZE / 2,
    730,
    SIZE - 160,
    42
  );

  if (input.soakedMm != null && input.criticalMm != null) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `26px ${MONO}`;
    y = wrap(
      ctx,
      `${input.soakedMm.toFixed(1)} mm soaked against a ${input.criticalMm.toFixed(1)} mm limit`,
      SIZE / 2,
      y + 14,
      SIZE - 160,
      38
    );
  }

  if (input.reviewerWasWrong) {
    ctx.fillStyle = PALETTE.tea;
    ctx.font = `30px ${MONO}`;
    wrap(ctx, "A STRANGER CALLED THIS WRONG", SIZE / 2, y + 26, SIZE - 160, 40);
  }

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `24px ${MONO}`;
  ctx.fillText("the-dunk.vercel.app", SIZE / 2, SIZE - 58);

  return canvas.toDataURL("image/jpeg", 0.92);
}

/** Hand the finished JPEG to the browser's download machinery. */
export function downloadCertificate(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
