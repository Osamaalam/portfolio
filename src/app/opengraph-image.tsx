import { ImageResponse } from "next/og";

export const alt = "Osama Alam | AI Architect & Founder — Autonomous Agents, RAG & Clinical AI";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#050608",
          backgroundImage:
            "radial-gradient(circle at 80% 20%, rgba(16, 185, 129, 0.18), transparent 45%), radial-gradient(circle at 20% 85%, rgba(6, 182, 212, 0.12), transparent 45%)",
          color: "#f4f4f5",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 18px",
              borderRadius: "9999px",
              border: "1px solid rgba(16, 185, 129, 0.35)",
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              color: "#34d399",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            Founder at EMRChains · Islamabad &amp; Doha
          </div>
          <div style={{ fontSize: "22px", color: "#a1a1aa", fontWeight: 500 }}>
            osamaalam.com
          </div>
        </div>

        {/* Center Hero */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "980px" }}>
          <div style={{ fontSize: "64px", fontWeight: 800, lineHeight: 1.08, letterSpacing: "-0.02em", color: "#ffffff" }}>
            Osama Alam
          </div>
          <div style={{ fontSize: "38px", fontWeight: 700, lineHeight: 1.2, color: "#34d399" }}>
            AI Architect &amp; Full-Stack Engineer
          </div>
          <div style={{ fontSize: "24px", lineHeight: 1.45, color: "#a1a1aa", maxWidth: "900px" }}>
            Production Autonomous AI Agents, Vector RAG Systems, Clinical Computer Vision, and Live Interactive Sandboxes.
          </div>
        </div>

        {/* Bottom Stack Tags */}
        <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
          {["Autonomous Agents", "Vector RAG (1024d)", "Medical Vision & YOLOe", "MCP Server (47k ICD-10)", "Next.js & FastAPI"].map(
            (tag) => (
              <div
                key={tag}
                style={{
                  padding: "10px 18px",
                  borderRadius: "12px",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  backgroundColor: "rgba(255, 255, 255, 0.04)",
                  color: "#e4e4e7",
                  fontSize: "18px",
                  fontWeight: 600,
                }}
              >
                {tag}
              </div>
            )
          )}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
