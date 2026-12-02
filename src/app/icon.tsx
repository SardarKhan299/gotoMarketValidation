import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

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
          backgroundColor: "#000000",
          color: "#ffffff",
          borderRadius: 6,
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="8.25" stroke="white" strokeWidth="1.6" />
          <path
            d="M4.5 12h10.1M12 3.75c2 2.15 3 4.9 3 8.25 0 2.8-.7 5.2-2.1 7.15M12 3.75c-2 2.15-3 4.9-3 8.25 0 1.4.16 2.7.48 3.9"
            stroke="white"
            strokeLinecap="round"
            strokeWidth="1.35"
          />
          <path
            d="m13 15.5 2.55-2.55 1.8 1.35 3.1-4.05m0 0h-2.8m2.8 0v2.8"
            stroke="white"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
