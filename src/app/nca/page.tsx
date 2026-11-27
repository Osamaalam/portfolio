import type { Metadata } from "next";
import NcaClient from "./NcaClient";

export const metadata: Metadata = {
  title: "Neural Cellular Automata Bio-Lab",
  description:
    "Interactive Neural Cellular Automata (NCA) morphogenesis and tissue self-regeneration lab with real-time 16-channel inspection.",
  keywords: [
    "Neural Cellular Automata",
    "NCA Morphogenesis",
    "Self-Healing AI",
    "Artificial Life Simulation",
  ],
  alternates: { canonical: "/nca" },
  openGraph: {
    title: "Neural Cellular Automata Bio-Lab | Osama Alam",
    description:
      "Interactive 16-channel Neural Cellular Automata tissue regeneration and morphogenesis simulator.",
    url: "/nca",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Neural Cellular Automata Bio-Lab | Osama Alam",
    description:
      "Watch self-repairing Neural Cellular Automata organisms heal in real time.",
  },
};

export default function NcaPage() {
  return <NcaClient />;
}
