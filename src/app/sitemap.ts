import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://osamaalam.com").replace(/\/+$/, "");
  const now = new Date();

  const routes: Array<{
    path: string;
    changeFrequency: "weekly" | "monthly";
    priority: number;
  }> = [
    { path: "", changeFrequency: "weekly", priority: 1.0 },
    { path: "/agents", changeFrequency: "monthly", priority: 0.9 },
    { path: "/rag", changeFrequency: "monthly", priority: 0.9 },
    { path: "/vision", changeFrequency: "monthly", priority: 0.9 },
    { path: "/audio", changeFrequency: "monthly", priority: 0.9 },
    { path: "/mcp", changeFrequency: "monthly", priority: 0.9 },
    { path: "/nca", changeFrequency: "monthly", priority: 0.8 },
    { path: "/neural-evolution", changeFrequency: "monthly", priority: 0.8 },
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
