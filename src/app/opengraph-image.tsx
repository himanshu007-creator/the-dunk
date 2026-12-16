import { ImageResponse } from "next/og";
import { SITE_NAME, TAGLINE } from "@/lib/site";

export const alt = `${SITE_NAME} — ${TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#efe7d6",
          color: "#1c1814",
          padding: 64,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div
            style={{
              fontSize: 22,
              letterSpacing: 8,
              textTransform: "uppercase",
              color: "#5c5345",
            }}
          >
            An apparatus in twelve stages
          </div>
          <div style={{ fontSize: 150, lineHeight: 1, marginTop: 18, letterSpacing: -4 }}>
            THE DUNK
          </div>
          <div style={{ fontSize: 34, color: "#6f4512", marginTop: 26, maxWidth: 620 }}>
            {TAGLINE}
          </div>
          <div style={{ fontSize: 22, color: "#5c5345", marginTop: 20, maxWidth: 620 }}>
            Biscuit immersion, solved by the Washburn equation and ruled on by a
            stranger who is allowed to be wrong.
          </div>
        </div>

        <svg width="330" height="420" viewBox="0 0 320 400" style={{ alignSelf: "center" }}>
          <circle cx="160" cy="96" r="52" fill="#c89a5e" />
          <circle cx="138" cy="80" r="6" fill="#a97c45" />
          <circle cx="176" cy="90" r="6" fill="#a97c45" />
          <circle cx="152" cy="112" r="6" fill="#a97c45" />
          <ellipse cx="160" cy="360" rx="120" ry="18" fill="#faf6ee" />
          <path d="M 70 210 L 86 326 Q 88 342 108 342 L 212 342 Q 232 342 234 326 L 250 210 Z" fill="#faf6ee" />
          <path d="M 246 236 C 292 240, 292 300, 244 302" stroke="#faf6ee" strokeWidth="16" fill="none" />
          <ellipse cx="160" cy="210" rx="90" ry="20" fill="#6b3f16" />
          <ellipse cx="160" cy="210" rx="90" ry="20" fill="none" stroke="#1c1814" strokeWidth="5" />
        </svg>

        <div
          style={{
            position: "absolute",
            bottom: 48,
            left: 64,
            fontSize: 20,
            color: "#2b5e6a",
            letterSpacing: 2,
          }}
        >
          12 DAYS OF [WEIRD] WORKFLOWS · BUILT ON INNGEST
        </div>
      </div>
    ),
    size
  );
}
