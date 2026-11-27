import type { Metadata } from "next";
import AgentsClient from "./AgentsClient";

export const metadata: Metadata = {
  title: "Multi-Agent Orchestrator Sandbox",
  description:
    "Live autonomous multi-agent workflow sandbox powered by Azure Foundry (DeepSeek-V4.1-Flash) with self-correction loops and Human-in-the-Loop gates.",
  keywords: [
    "Multi-Agent Orchestration",
    "Autonomous AI Agents",
    "Human in the Loop AI",
    "Azure AI Foundry",
    "DeepSeek",
  ],
  alternates: { canonical: "/agents" },
  openGraph: {
    title: "Multi-Agent Orchestrator Sandbox | Osama Alam",
    description:
      "Test autonomous multi-agent engineering, marketing, and operations workflows with self-correction and HITL gates.",
    url: "/agents",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Multi-Agent Orchestrator Sandbox | Osama Alam",
    description:
      "Interactive multi-agent workflow sandbox with live code/QA self-correction loops.",
  },
};

export default function AgentsPage() {
  return <AgentsClient />;
}
