import type { Metadata } from "next";
import RagClient from "./RagClient";

export const metadata: Metadata = {
  title: "Client-Side Vector RAG Sandbox",
  description:
    "Interactive PDF vector RAG playground using browser-side chunking, Web Worker cosine similarity, and Azure Foundry Cohere-Embed-V5-Pro + DeepSeek-V4.1-Flash.",
  keywords: [
    "Vector RAG Sandbox",
    "Client-Side PDF RAG",
    "Cohere Embed V5 Pro",
    "DeepSeek RAG",
    "Web Worker Vector Search",
  ],
  alternates: { canonical: "/rag" },
  openGraph: {
    title: "Client-Side Vector RAG Sandbox | Osama Alam",
    description:
      "Upload any PDF for browser-local chunking, 1024-dim Cohere embeddings, and grounded Q&A via Azure Foundry.",
    url: "/rag",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Client-Side Vector RAG Sandbox | Osama Alam",
    description:
      "Interactive PDF vector RAG pipeline with live node inspection and cosine similarity telemetry.",
  },
};

export default function RagPage() {
  return <RagClient />;
}
