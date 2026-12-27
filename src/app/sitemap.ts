import type { MetadataRoute } from "next";
import { getCachedCatalog } from "@/lib/restaurants-server";
import { getSiteUrl } from "@/lib/site-url";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/explore",
    "/map",
    "/municipalities",
    "/compare",
  ].map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: path === "" || path === "/explore" ? "daily" : "weekly",
    priority: path === "" ? 1.0 : path === "/explore" ? 0.9 : 0.7,
  }));

  try {
    const catalog = await getCachedCatalog();
    const restaurantRoutes: MetadataRoute.Sitemap = catalog.restaurants.map((r) => ({
      url: `${baseUrl}/restaurants/${r.slug}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
    const municipalityRoutes: MetadataRoute.Sitemap = catalog.municipalities.map((m) => ({
      url: `${baseUrl}/explore?municipality=${encodeURIComponent(m.slug)}`,
      changeFrequency: "weekly",
      priority: 0.5,
    }));
    return [...staticRoutes, ...municipalityRoutes, ...restaurantRoutes];
  } catch {
    return staticRoutes;
  }
}
