import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/checkout", "/account", "/admin", "/login", "/auth"] }], sitemap: `${SITE_URL}/sitemap.xml` };
}
