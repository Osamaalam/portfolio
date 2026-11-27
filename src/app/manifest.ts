import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Osama Alam | AI Architect & Founder",
    short_name: "Osama Alam",
    description:
      "Portfolio and live AI sandboxes of Osama Alam: Autonomous AI Agents, Vector RAG, Clinical Vision, Speech Transcription, and MCP Servers.",
    start_url: "/",
    display: "standalone",
    background_color: "#030303",
    theme_color: "#10b981",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
