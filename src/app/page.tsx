import type { Metadata } from "next";
import HomeClient from "./HomeClient";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://osamaalam.com").replace(/\/+$/, "");

export const metadata: Metadata = {
  title: "Osama Alam | AI Architect & Founder — Autonomous Agents, RAG & Clinical AI",
  description:
    "Portfolio of Osama Alam (Founder of EMRChains, AI Engineer at NexGen Technology). Production Autonomous AI Agents, Vector RAG Systems, Clinical Computer Vision, Speech AI, and Live Interactive Sandboxes.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Osama Alam | AI Architect & Founder",
    description:
      "Production Autonomous AI Agents, Vector RAG Systems, Clinical Computer Vision, and 7 Live Interactive AI Sandboxes.",
    url: "/",
    type: "website",
  },
};

const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ProfilePage",
      "@id": `${siteUrl}/#profilepage`,
      url: siteUrl,
      name: "Osama Alam — AI Architect & Founder",
      mainEntity: { "@id": `${siteUrl}/#person` },
    },
    {
      "@type": "ProfessionalService",
      "@id": `${siteUrl}/#service`,
      name: "Osama Alam AI Architecture & Engineering",
      url: siteUrl,
      provider: { "@id": `${siteUrl}/#person` },
      areaServed: ["Qatar", "Pakistan", "Global"],
      serviceType: [
        "Healthcare Clinical AI Integration",
        "Multi-Agent Workflow & RAG Systems",
        "Full-Stack AI Product Development",
      ],
    },
    {
      "@type": "ItemList",
      name: "Interactive AI Sandboxes",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Agent Sandbox", url: `${siteUrl}/agents` },
        { "@type": "ListItem", position: 2, name: "Vector RAG Sandbox", url: `${siteUrl}/rag` },
        { "@type": "ListItem", position: 3, name: "Vision & YOLOe Sandbox", url: `${siteUrl}/vision` },
        { "@type": "ListItem", position: 4, name: "Audio Sandbox", url: `${siteUrl}/audio` },
        { "@type": "ListItem", position: 5, name: "Clinical ICD-10 MCP Server", url: `${siteUrl}/mcp` },
        { "@type": "ListItem", position: 6, name: "NCA Bio-Lab", url: `${siteUrl}/nca` },
        { "@type": "ListItem", position: 7, name: "Neuro-Evolution Arena", url: `${siteUrl}/neural-evolution` },
      ],
    },
  ],
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }}
      />
      <HomeClient />
    </>
  );
}
