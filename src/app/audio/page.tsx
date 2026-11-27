import type { Metadata } from "next";
import AudioClient from "./AudioClient";

export const metadata: Metadata = {
  title: "Audio Intelligence & Structuring Sandbox",
  description:
    "Audio transcription via Azure Foundry MAI-Transcribe-2 and LLM note-structuring via DeepSeek-V4.1-Flash with live telemetry.",
  keywords: [
    "Speech to Text AI",
    "MAI-Transcribe-2",
    "Azure Speech Fast Transcription",
    "Audio Note Structuring",
  ],
  alternates: { canonical: "/audio" },
  openGraph: {
    title: "Audio Intelligence & Structuring Sandbox | Osama Alam",
    description:
      "Transcribe recordings via Azure Foundry MAI-Transcribe-2 and structure notes with DeepSeek-V4.1-Flash.",
    url: "/audio",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Audio Intelligence & Structuring Sandbox | Osama Alam",
    description:
      "Speech transcription and automated LLM note structuring sandbox.",
  },
};

export default function AudioPage() {
  return <AudioClient />;
}
