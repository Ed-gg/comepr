import { createClient } from "@/lib/supabase/server";
import { ExploreClient } from "@/components/explore/ExploreClient";
import {
  getCachedCatalog,
  queryCatalog,
  resolveMunicipalityId,
} from "@/lib/restaurants-server";
import { getCurrentUser } from "@/lib/auth-server";

interface ExplorePageProps {
  searchParams: Promise<{
    q?: string;
    municipality?: string;
    cuisine?: string;
    price?: string;
    sort?: string;
    page?: string;
    lat?: string;
    lng?: string;
  }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const [params, catalog, user] = await Promise.all([
    searchParams,
    getCachedCatalog(),
    getCurrentUser(),
  ]);

  let visitedIds: string[] = [];
  let favoriteIds: string[] = [];
  let wantIds: string[] = [];

  if (user) {
    const supabase = await createClient();
    const [{ data: visits }, { data: favorites }, { data: wants }] = await Promise.all([
      supabase.from("visits").select("restaurant_id").eq("user_id", user.id),
      supabase.from("favorites").select("restaurant_id").eq("user_id", user.id),
      supabase.from("want_to_visit").select("restaurant_id").eq("user_id", user.id),
    ]);

    visitedIds = Array.from(new Set((visits ?? []).map((v) => v.restaurant_id)));
    favoriteIds = (favorites ?? []).map((f) => f.restaurant_id);
    wantIds = (wants ?? []).map((w) => w.restaurant_id);
  }

  const initialQuery = params.q || "";
  const initialMunicipality = resolveMunicipalityId(catalog, params.municipality);
  const initialCuisine = params.cuisine || "";
  const initialPrice = params.price || "";
  const initialSort =
    params.sort === "highest_rated" ? "google_rating" : params.sort || "discover";
  const initialPage = Math.max(1, Number(params.page || 1) || 1);
  const initialLat =
    params.lat !== undefined && params.lat !== "" && Number.isFinite(Number(params.lat))
      ? Number(params.lat)
      : null;
  const initialLng =
    params.lng !== undefined && params.lng !== "" && Number.isFinite(Number(params.lng))
      ? Number(params.lng)
      : null;

  const initialResult = queryCatalog(catalog, {
    q: initialQuery,
    municipality: initialMunicipality,
    cuisine: initialCuisine,
    price: initialPrice,
    sort: initialSort,
    page: initialPage,
    pageSize: 15,
    lat: initialLat,
    lng: initialLng,
  });

  return (
    <ExploreClient
      initialItems={initialResult.items}
      initialTotal={initialResult.total}
      initialTotalPages={initialResult.totalPages}
      initialPage={initialResult.page}
      totalCatalog={initialResult.totalCatalog}
      municipalities={catalog.municipalities}
      municipalityCounts={catalog.municipalityCounts}
      cuisines={catalog.cuisines}
      tagCounts={catalog.tagCounts}
      visitedIds={visitedIds}
      favoriteIds={favoriteIds}
      wantIds={wantIds}
      initialInterpreted={initialResult.interpreted ?? null}
      initialIslandWideCount={initialResult.islandWideCount ?? 0}
      initialCoords={
        initialLat !== null && initialLng !== null
          ? { lat: initialLat, lng: initialLng }
          : null
      }
      initialFilters={{
        q: initialQuery,
        municipalityId: initialMunicipality,
        cuisine: initialCuisine,
        price: initialPrice,
        sort: initialSort,
      }}
    />
  );
}
