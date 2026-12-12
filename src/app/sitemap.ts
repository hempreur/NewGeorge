import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/security";
import { upcomingEvents } from "@/lib/public-data";
import { LEGAL_SLUGS } from "@/lib/legal";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl();
  const events = await upcomingEvents().catch(() => []);
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/menu`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/evenements`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/reserver`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.7 },
    ...events.map((e) => ({ url: `${base}/evenements/${e.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...LEGAL_SLUGS.map((s) => ({ url: `${base}/legal/${s}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
