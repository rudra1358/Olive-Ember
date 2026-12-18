import { ImageResponse } from "next/og";
import { site } from "@/data/site";

export const alt = `${site.name}: ${site.tagline}`;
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
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "radial-gradient(circle at 75% 80%, #5a2a12 0%, #1a120d 45%, #0e0c0a 75%)",
          color: "#f4ece1",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 22, letterSpacing: 6, color: "#ec7a43", textTransform: "uppercase", fontFamily: "sans-serif" }}>
          Wood-fire kitchen · {site.city}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 120, lineHeight: 1 }}>Olive & Ember</div>
          <div style={{ fontSize: 40, marginTop: 24, color: "#b6a796", fontStyle: "italic" }}>One fire. Two kitchens.</div>
        </div>
        <div style={{ display: "flex", width: 120, height: 3, background: "#ec7a43" }} />
      </div>
    ),
    size,
  );
}
