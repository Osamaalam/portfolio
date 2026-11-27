import type { Metadata } from "next";
import NeuralEvolutionClient from "./NeuralEvolutionClient";

export const metadata: Metadata = {
  title: "Neuro-Evolution Survival Arena",
  description:
    "Real-time genetic algorithm and neural network evolution simulator with raycast sensors, predator dynamics, and live topology visualization.",
  keywords: [
    "Neuro-Evolution",
    "Genetic Algorithm Simulator",
    "Neural Network Visualization",
    "Reinforcement Learning Sandbox",
  ],
  alternates: { canonical: "/neural-evolution" },
  openGraph: {
    title: "Neuro-Evolution Survival Arena | Osama Alam",
    description:
      "Interactive genetic algorithm and neural network evolution simulation with live topology inspection.",
    url: "/neural-evolution",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Neuro-Evolution Survival Arena | Osama Alam",
    description:
      "Real-time genetic neural network simulation with raycast sensors and predator dynamics.",
  },
};

export default function NeuralEvolutionPage() {
  return <NeuralEvolutionClient />;
}
