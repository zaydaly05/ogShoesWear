import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/lib/products";
import { SITE_URL } from "@/lib/config";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    ...PRODUCTS.map(p => ({ url: `${SITE_URL}/shoes/${p.id}`, changeFrequency: "weekly" as const, priority: 0.8 }))
  ];
}
