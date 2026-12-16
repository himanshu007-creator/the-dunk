import { ImageResponse } from "next/og";
import { oneDunk } from "@/db/queries";
import { biscuitById } from "@/lib/washburn";

export const alt = "A dunk certificate";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The share mechanic: a certificate for one specific biscuit.
 *
 * A link to a dunk is worth clicking only if the preview already says what
 * happened to it, so the verdict, the temperature and the measurement all go
 * in the picture.
 */
export default async function DunkImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dunk = await oneDunk(id).catch(() => null);

  const biscuit = dunk ? biscuitById(dunk.biscuitId) : null;
  const held = dunk?.predictedSurvival;
  const settled = held !== null && held !== undefined;

  const accent = !settled ? "#6f4512" : held ? "#396130" : "#a8321e";
  const headline = !settled
    ? "STILL IN THE TEA"
    : held
      ? "STRUCTURAL INTEGRITY MAINTAINED"
      : "LOST AT SEA";

  const facts: [string, string][] = dunk
    ? [
        ["specimen", biscuit?.name ?? dunk.biscuitId],
        ["tea", `${dunk.teaTempC.toFixed(0)} °C`],
        ["held", dunk.immersionSeconds ? `${dunk.immersionSeconds.toFixed(1)} s` : "–"],
        ["doctrine", dunk.doctrine ?? "undrawn"],
      ]
    : [["specimen", "unknown"]];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#efe7d6",
          color: "#1c1814",
          padding: 64,
          border: `10px solid ${accent}`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 22, letterSpacing: 8, color: "#5c5345" }}>
            THE DUNK · CERTIFICATE OF IMMERSION
          </div>
          <div
            style={{
              fontSize: headline.length > 22 ? 72 : 96,
              lineHeight: 1.05,
              marginTop: 24,
              color: accent,
              maxWidth: 1000,
            }}
          >
            {headline}
          </div>
          {dunk && dunk.soakedMm !== null && dunk.criticalMm !== null ? (
            <div style={{ fontSize: 32, color: "#1c1814", marginTop: 24 }}>
              {dunk.soakedMm.toFixed(1)} mm soaked against a {dunk.criticalMm.toFixed(1)} mm limit
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", gap: 56 }}>
          {facts.map(([label, value]) => (
            <div key={label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 18, letterSpacing: 4, color: "#5c5345" }}>
                {label.toUpperCase()}
              </div>
              <div style={{ fontSize: 34, marginTop: 8 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
