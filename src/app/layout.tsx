import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://osamaalam.com").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Osama Alam | AI Architect & Founder — Autonomous Agents, RAG & Clinical AI",
    template: "%s | Osama Alam",
  },
  description:
    "Portfolio of Osama Alam, AI Architect and Founder of EMRChains. Building production Autonomous AI Agents, Vector RAG Systems, Clinical Computer Vision, Speech AI, and Full-Stack Web Applications.",
  applicationName: "Osama Alam Portfolio",
  authors: [{ name: "Osama Alam", url: siteUrl }],
  creator: "Osama Alam",
  publisher: "Osama Alam",
  category: "technology",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  keywords: [
    "Osama Alam",
    "EMRChains",
    "AI Architect",
    "Autonomous AI Agents",
    "Multi-Agent Workflows",
    "Vector RAG Systems",
    "Healthcare Clinical AI",
    "Medical Imaging AI",
    "Model Context Protocol MCP",
    "Azure AI Foundry",
    "Next.js AI Developer",
    "Full-Stack AI Engineer",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    title: "Osama Alam | AI Architect & Founder",
    description:
      "Production Autonomous AI Agents, Vector RAG Systems, Clinical Computer Vision, and Interactive AI Sandboxes.",
    siteName: "Osama Alam",
  },
  twitter: {
    card: "summary_large_image",
    title: "Osama Alam | AI Architect & Founder",
    description:
      "Production Autonomous AI Agents, Vector RAG Systems, Clinical Computer Vision, and Full-Stack AI Engineering.",
  },
};

const themeInitScript = `(function(){try{var t=localStorage.getItem("portfolio-theme");var d=t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark")}else{document.documentElement.classList.remove("dark")}}catch(e){document.documentElement.classList.add("dark")}})();`;

const personJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${siteUrl}/#person`,
      name: "Osama Alam",
      url: siteUrl,
      image: `${siteUrl}/icon.png`,
      email: "mailto:osamaalam@emrchains.com",
      jobTitle: "AI Architect & Founder",
      worksFor: {
        "@type": "Organization",
        name: "EMRChains",
      },
      alumniOf: [
        {
          "@type": "CollegeOrUniversity",
          name: "National University of Sciences and Technology (NUST)",
        },
        {
          "@type": "CollegeOrUniversity",
          name: "Air University",
        },
      ],
      knowsAbout: [
        "Autonomous AI Agents",
        "Retrieval-Augmented Generation (RAG)",
        "Healthcare AI",
        "Computer Vision",
        "Model Context Protocol (MCP)",
        "Next.js",
        "PyTorch",
        "FastAPI",
      ],
      sameAs: [
        "https://github.com/Osamaalam",
        "https://www.linkedin.com/in/osamaalam-/",
        "https://www.upwork.com/freelancers/~01e71cf1957688ace7",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "Osama Alam Portfolio & AI Labs",
      description:
        "Interactive AI engineering portfolio featuring live Multi-Agent, RAG, Computer Vision, Speech, MCP, NCA, and Neuro-Evolution sandboxes.",
      publisher: { "@id": `${siteUrl}/#person` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
