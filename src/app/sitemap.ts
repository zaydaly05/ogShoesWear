import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { SITE_URL } from "@/lib/config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getCatalog();
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/shop`, changeFrequency: "daily", priority: 0.9 },
    ...["size-guide", "help", "about", "returns", "privacy", "terms"].map(p => ({ url: `${SITE_URL}/${p}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    ...products.map(p => ({ url: `${SITE_URL}/shoes/${p.id}`, changeFrequency: "weekly" as const, priority: 0.8 }))
  ];
}
