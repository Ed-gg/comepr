import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/settings", "/my-places", "/visited", "/want-to-visit", "/favorites", "/journal", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
