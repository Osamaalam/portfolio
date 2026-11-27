import type { Metadata } from "next";
import McpClient from "./McpClient";

export const metadata: Metadata = {
  title: "Clinical ICD-10 MCP Server & Sandbox",
  description:
    "Live Model Context Protocol (MCP) SSE server and clinical ICD-10-CM semantic vector search & EHR report analyzer powered by Azure Foundry and Qdrant.",
  keywords: [
    "Model Context Protocol",
    "MCP Server SSE",
    "ICD-10-CM Vector Search",
    "Clinical EHR NLP",
    "Qdrant Healthcare AI",
  ],
  alternates: { canonical: "/mcp" },
  openGraph: {
    title: "Clinical ICD-10 MCP Server & Sandbox | Osama Alam",
    description:
      "Live MCP SSE server exposing 47,025 ICD-10-CM clinical codes and EHR report analysis.",
    url: "/mcp",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Clinical ICD-10 MCP Server & Sandbox | Osama Alam",
    description:
      "Live Model Context Protocol server for ICD-10 semantic search and clinical note analysis.",
  },
};

export default function McpPage() {
  return <McpClient />;
}
