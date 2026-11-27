import type { Metadata } from "next";
import VisionClient from "./VisionClient";

export const metadata: Metadata = {
  title: "Multi-Engine AI Vision & YOLOe Sandbox",
  description:
    "Multi-engine computer vision sandbox combining browser-local Tesseract.js OCR, Azure Foundry Vision LLM (DeepSeek-V4.1-Flash), and server-side YOLOe open-vocabulary segmentation.",
  keywords: [
    "YOLOe Open Vocabulary Segmentation",
    "Computer Vision Sandbox",
    "Multimodal Vision LLM",
    "Tesseract.js Browser OCR",
    "Document Intelligence",
  ],
  alternates: { canonical: "/vision" },
  openGraph: {
    title: "Multi-Engine AI Vision & YOLOe Sandbox | Osama Alam",
    description:
      "Compare browser Tesseract OCR, Azure Foundry Vision Q&A, and server-side YOLOe polygon segmentation.",
    url: "/vision",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Multi-Engine AI Vision & YOLOe Sandbox | Osama Alam",
    description:
      "Tesseract.js OCR, DeepSeek Vision Q&A, and YOLOe open-vocabulary polygon segmentation.",
  },
};

export default function VisionPage() {
  return <VisionClient />;
}
