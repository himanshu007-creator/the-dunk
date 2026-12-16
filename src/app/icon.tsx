import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** A biscuit, half under the tea line. There was no favicon at all before. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0806",
        }}
      >
        <svg width="64" height="64" viewBox="0 0 64 64">
          <circle cx="32" cy="26" r="15" fill="#c89a5e" />
          <circle cx="26" cy="21" r="2" fill="#a97c45" />
          <circle cx="36" cy="25" r="2" fill="#a97c45" />
          <circle cx="30" cy="31" r="2" fill="#a97c45" />
          <path d="M 0 38 H 64 V 64 H 0 Z" fill="#0a0806" />
          <rect x="4" y="36" width="56" height="5" rx="2" fill="#c8842a" />
        </svg>
      </div>
    ),
    size
  );
}
