import { createClient as createAnonClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  buildSearchEntry,
  compareByComeprRating,
  compareByGoogleRating,
  getRestaurantSearchScore,
  NEARBY_RADIUS_MILES,
  normalizeSearchText,
  parseNaturalLanguageQuery,
  type ParsedSearchQuery,
  type PrecomputedSearchEntry,
} from "@/lib/restaurants";
import type { Municipality, Restaurant } from "@/types/database";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

export interface CatalogRestaurant {
  id: string;
  name: string;
  slug: string;
  municipality_id: number;
  latitude: number | null;
  longitude: number | null;
  price_range: 1 | 2 | 3 | 4 | null;
  primary_cuisine: string | null;
  main_photo_url: string | null;
  google_rating: number | null;
  google_review_count: number | null;
  comepr_avg_rating: number | null;
  comepr_review_count: number;
  is_local_business: boolean;
  tags: string[];
}

export interface MapPinRestaurant {
  id: string;
  name: string;
  slug: string;
  municipality_id: number;
  latitude: number | null;
  longitude: number | null;
  price_range: 1 | 2 | 3 | 4 | null;
  primary_cuisine: string | null;
}

export interface CatalogData {
  version: number;
  restaurants: CatalogRestaurant[];
  mapPins: MapPinRestaurant[];
  municipalities: Municipality[];
  municipalityById: Map<number, Municipality>;
  municipalityBySlug: Map<string, Municipality>;
  municipalityCounts: Record<number, number>;
  tagCounts: Record<string, number>;
  cuisines: string[];
  searchIndex: Map<string, PrecomputedSearchEntry>;
  fetchedAt: number;
}

export interface CatalogQueryParams {
  q?: string;
  municipality?: string;
  cuisine?: string;
  price?: string;
  sort?: string;
  status?: "all" | "visited" | "unvisited" | "favorites" | "want";
  page?: number;
  pageSize?: number;
  seed?: number;
  nearby?: boolean;
  lat?: number | null;
  lng?: number | null;
  random?: boolean;
  visitedIds?: Set<string>;
  favoriteIds?: Set<string>;
  wantIds?: Set<string>;
}

export interface CatalogQueryResult {
  items: Restaurant[];
  total: number;
  totalCatalog: number;
  page: number;
  pageSize: number;
  totalPages: number;
  randomSlug?: string | null;
  interpreted?: ParsedSearchQuery | null;
  islandWideCount?: number;
}

const CATALOG_VERSION = 2;
const CATALOG_TTL_MS = 5 * 60 * 1000; // 5 minutes
const BATCH_SIZE = 1000;

const globalCache = globalThis as unknown as {
  __comeprCatalogCache?: CatalogData;
  __comeprCatalogInFlight?: Promise<CatalogData>;
};

export function invalidateCatalogCache() {
  globalCache.__comeprCatalogCache = undefined;
  globalCache.__comeprCatalogInFlight = undefined;
}

function getDistanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Fast deterministic hash for seeded shuffle across pages
function seededRank(id: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 2654435761) >>> 0;
  }
  return h;
}

export function hydrateCatalogRestaurant(
  r: CatalogRestaurant,
  municipalityById: Map<number, Municipality>
): Restaurant {
  return {
    ...r,
    address: "",
    description: null,
    phone: null,
    website: null,
    menu_url: null,
    reservation_url: null,
    google_maps_url: null,
    google_place_id: null,
    opening_hours: null,
    delivery_options: [],
    status: "open",
    is_approved: true,
    created_by: null,
    created_at: "",
    municipality: municipalityById.get(r.municipality_id),
  };
}

async function fetchCatalogFromSupabase(): Promise<CatalogData> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const supabase = createAnonClient(url, anonKey);

  // Wave 1: counts + small lookup tables in parallel
  const [
    { count: restCount },
    { count: rtCount },
    { data: municipalities },
    { data: tagRows },
  ] = await Promise.all([
    supabase
      .from("restaurants")
      .select("id", { count: "exact", head: true })
      .eq("is_approved", true),
    supabase.from("restaurant_tags").select("restaurant_id", { count: "exact", head: true }),
    supabase
      .from("municipalities")
      .select("id, name, slug, region, latitude, longitude")
      .order("name"),
    supabase.from("tags").select("id, name"),
  ]);

  const restPages = Math.max(1, Math.ceil((restCount ?? 0) / BATCH_SIZE));
  const tagPages = Math.max(1, Math.ceil((rtCount ?? 0) / BATCH_SIZE));

  // Wave 2: all restaurant batches + all tag batches in ONE parallel wave
  const [restBatchResults, tagBatchResults] = await Promise.all([
    Promise.all(
      Array.from({ length: restPages }, (_, i) =>
        supabase
          .from("restaurants")
          .select(
            "id, name, slug, municipality_id, latitude, longitude, price_range, primary_cuisine, main_photo_url, google_rating, google_review_count, comepr_avg_rating, comepr_review_count, is_local_business"
          )
          .eq("is_approved", true)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(i * BATCH_SIZE, i * BATCH_SIZE + BATCH_SIZE - 1)
      )
    ),
    Promise.all(
      Array.from({ length: tagPages }, (_, i) =>
        supabase
          .from("restaurant_tags")
          .select("restaurant_id, tag_id")
          .order("restaurant_id", { ascending: true })
          .order("tag_id", { ascending: true })
          .range(i * BATCH_SIZE, i * BATCH_SIZE + BATCH_SIZE - 1)
      )
    ),
  ]);

  const municipalityList = (municipalities ?? []) as Municipality[];
  const municipalityById = new Map<number, Municipality>();
  const municipalityBySlug = new Map<string, Municipality>();
  for (const m of municipalityList) {
    municipalityById.set(m.id, m);
    municipalityBySlug.set(m.slug, m);
  }

  const tagNameById = new Map<string, string>();
  for (const t of tagRows ?? []) {
    tagNameById.set(t.id, t.name);
  }

  const tagsByRestaurant = new Map<string, string[]>();
  const usedTags = new Set<string>();
  for (const batch of tagBatchResults) {
    for (const row of batch.data ?? []) {
      const name = tagNameById.get(row.tag_id);
      if (!name) continue;
      usedTags.add(name);
      const list = tagsByRestaurant.get(row.restaurant_id);
      if (list) list.push(name);
      else tagsByRestaurant.set(row.restaurant_id, [name]);
    }
  }

  const restaurants: CatalogRestaurant[] = [];
  const mapPins: MapPinRestaurant[] = [];
  const municipalityCounts: Record<number, number> = {};
  const tagCounts: Record<string, number> = {};
  const searchIndex = new Map<string, PrecomputedSearchEntry>();
  const seenIds = new Set<string>();

  for (const batch of restBatchResults) {
    for (const r of batch.data ?? []) {
      if (seenIds.has(r.id)) continue;
      seenIds.add(r.id);

      const tags = tagsByRestaurant.get(r.id) ?? [];
      const item: CatalogRestaurant = {
        id: r.id,
        name: r.name,
        slug: r.slug,
        municipality_id: r.municipality_id,
        latitude: r.latitude,
        longitude: r.longitude,
        price_range: r.price_range,
        primary_cuisine: r.primary_cuisine,
        main_photo_url: r.main_photo_url,
        google_rating: r.google_rating,
        google_review_count: r.google_review_count,
        comepr_avg_rating: r.comepr_avg_rating,
        comepr_review_count: r.comepr_review_count ?? 0,
        is_local_business: r.is_local_business,
        tags,
      };
      restaurants.push(item);

      municipalityCounts[r.municipality_id] = (municipalityCounts[r.municipality_id] ?? 0) + 1;
      for (const tag of tags) {
        tagCounts[tag] = (tagCounts[tag] ?? 0) + 1;
      }

      searchIndex.set(
        r.id,
        buildSearchEntry(hydrateCatalogRestaurant(item, municipalityById))
      );

      mapPins.push({
        id: r.id,
        name: r.name,
        slug: r.slug,
        municipality_id: r.municipality_id,
        latitude: r.latitude,
        longitude: r.longitude,
        price_range: r.price_range,
        primary_cuisine: r.primary_cuisine,
      });
    }
  }

  return {
    version: CATALOG_VERSION,
    restaurants,
    mapPins,
    municipalities: municipalityList,
    municipalityById,
    municipalityBySlug,
    municipalityCounts,
    tagCounts,
    cuisines: Array.from(usedTags).sort(),
    searchIndex,
    fetchedAt: Date.now(),
  };
}

/**
 * Returns the public restaurant catalog from a fast in-process cache (5-min TTL)
 * so /explore, /map, /api/restaurants, and / respond in milliseconds.
 */
export async function getCachedCatalog(): Promise<CatalogData> {
  const cached = globalCache.__comeprCatalogCache;
  if (
    cached &&
    cached.version === CATALOG_VERSION &&
    Date.now() - cached.fetchedAt < CATALOG_TTL_MS
  ) {
    return cached;
  }

  if (globalCache.__comeprCatalogInFlight) {
    return globalCache.__comeprCatalogInFlight;
  }

  const promise = fetchCatalogFromSupabase()
    .then((data) => {
      globalCache.__comeprCatalogCache = data;
      return data;
    })
    .finally(() => {
      globalCache.__comeprCatalogInFlight = undefined;
    });

  globalCache.__comeprCatalogInFlight = promise;
  return promise;
}

/**
 * Resolves a municipality query param (numeric ID or slug) to its numeric ID string.
 */
export function resolveMunicipalityId(catalog: CatalogData, raw?: string | null): string {
  if (!raw) return "";
  const asNum = Number(raw);
  if (Number.isInteger(asNum) && catalog.municipalityById.has(asNum)) {
    return String(asNum);
  }
  const bySlug = catalog.municipalityBySlug.get(raw);
  return bySlug ? String(bySlug.id) : "";
}

/**
 * Runs filtering, relevance scoring, sorting, pagination (or random pick)
 * entirely in memory against the cached catalog.
 */
export function queryCatalog(
  catalog: CatalogData,
  params: CatalogQueryParams
): CatalogQueryResult {
  const rawQuery = (params.q ?? "").trim();
  const parsed = rawQuery ? parseNaturalLanguageQuery(rawQuery, catalog.municipalities) : null;
  const interpreted = parsed?.isNatural ? parsed : null;

  // Explicit dropdown filters always win over natural-language inferred filters
  const explicitMunicipality = resolveMunicipalityId(catalog, params.municipality);
  const explicitPrice = (params.price ?? "").trim();
  const explicitSort =
    params.sort === "highest_rated"
      ? "google_rating"
      : params.sort && params.sort !== "discover"
      ? params.sort
      : "";

  const q = parsed ? parsed.foodQuery : "";
  const inferredTown =
    !explicitMunicipality && parsed?.municipalityId
      ? catalog.municipalityById.get(Number(parsed.municipalityId)) ?? null
      : null;
  const cuisineNorm = normalizeSearchText(params.cuisine);
  const price = explicitPrice || (parsed?.price ?? "");
  const sort = explicitSort || (parsed?.sort ?? "") || "discover";
  const status = params.status || "all";
  const pageSize = Math.min(Math.max(params.pageSize ?? 15, 1), 60);
  const hasCoords = typeof params.lat === "number" && typeof params.lng === "number";

  // Location-based search anchor:
  // 1) Explicit "in/near <town>" search -> radius around that municipality center (includes nearby towns!)
  // 2) "near me" / "nearby" search -> radius around user's coordinates
  // 3) Browse-nearby mode (no search/filters) -> radius around user's coordinates
  const useTownRadius = Boolean(inferredTown);
  const useNearMeRadius = Boolean(parsed?.nearMe && hasCoords && !explicitMunicipality && !inferredTown);
  const useBrowseNearby = Boolean(
    params.nearby && hasCoords && !rawQuery && !explicitMunicipality && !cuisineNorm
  );
  const anchorLat = useTownRadius
    ? inferredTown!.latitude
    : hasCoords
    ? params.lat!
    : null;
  const anchorLng = useTownRadius
    ? inferredTown!.longitude
    : hasCoords
    ? params.lng!
    : null;
  const useRadiusFilter = useTownRadius || useNearMeRadius || useBrowseNearby;

  const scored: { item: CatalogRestaurant; score: number; dist: number }[] = [];
  let islandWideCount = 0;

  for (const r of catalog.restaurants) {
    if (cuisineNorm) {
      const primaryNorm = normalizeSearchText(r.primary_cuisine);
      const hasCuisineTag = r.tags.some((t) => {
        const tn = normalizeSearchText(t);
        return tn === cuisineNorm || tn.includes(cuisineNorm);
      });
      if (!primaryNorm.includes(cuisineNorm) && !hasCuisineTag) continue;
    }

    if (price && String(r.price_range) !== price) continue;

    if (status === "visited" && !params.visitedIds?.has(r.id)) continue;
    if (status === "unvisited" && params.visitedIds?.has(r.id)) continue;
    if (status === "favorites" && !params.favoriteIds?.has(r.id)) continue;
    if (status === "want" && !params.wantIds?.has(r.id)) continue;

    const score = q
      ? getRestaurantSearchScore(
          catalog.searchIndex.get(r.id) ??
            hydrateCatalogRestaurant(r, catalog.municipalityById),
          q
        )
      : 1;
    if (score === 0) continue;

    // Dropdown selection stays exact to the chosen municipality
    if (explicitMunicipality && String(r.municipality_id) !== explicitMunicipality) {
      continue;
    }

    let dist = 9999;
    if (
      anchorLat !== null &&
      anchorLng !== null &&
      typeof r.latitude === "number" &&
      typeof r.longitude === "number"
    ) {
      dist = getDistanceMiles(anchorLat, anchorLng, r.latitude, r.longitude);
    }

    if (useRadiusFilter) {
      const inTargetTown =
        useTownRadius && inferredTown && r.municipality_id === inferredTown.id;
      const withinRadius = dist <= NEARBY_RADIUS_MILES;
      if (!inTargetTown && !withinRadius) {
        if ((useTownRadius || useNearMeRadius) && q) {
          islandWideCount++;
        }
        continue;
      }
    }

    scored.push({ item: r, score, dist });
  }

  if (params.random) {
    const pool = scored.length > 0 ? scored.map((s) => s.item) : catalog.restaurants;
    const pick = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
    return {
      items: [],
      total: scored.length,
      totalCatalog: catalog.restaurants.length,
      page: 1,
      pageSize,
      totalPages: Math.max(1, Math.ceil(scored.length / pageSize)),
      randomSlug: pick?.slug ?? null,
      interpreted,
      islandWideCount: scored.length === 0 ? islandWideCount : 0,
    };
  }

  let ordered: CatalogRestaurant[];

  if (sort === "closest" && anchorLat !== null && anchorLng !== null) {
    ordered = scored
      .sort((a, b) => {
        if (q && b.score !== a.score) return b.score - a.score;
        return a.dist - b.dist;
      })
      .map((s) => s.item);
  } else if (sort === "google_rating") {
    ordered = scored
      .sort((a, b) => {
        if (q && b.score !== a.score) return b.score - a.score;
        return compareByGoogleRating(
          a.item as unknown as Restaurant,
          b.item as unknown as Restaurant
        );
      })
      .map((s) => s.item);
  } else if (sort === "comepr_rating") {
    ordered = scored
      .map((s) => s.item)
      .sort((a, b) =>
        compareByComeprRating(a as unknown as Restaurant, b as unknown as Restaurant)
      );
  } else if (sort === "name") {
    ordered = scored.map((s) => s.item).sort((a, b) => a.name.localeCompare(b.name));
  } else if (q) {
    ordered = scored
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return compareByGoogleRating(
          a.item as unknown as Restaurant,
          b.item as unknown as Restaurant
        );
      })
      .map((s) => s.item);
  } else if (useTownRadius) {
    ordered = scored.sort((a, b) => a.dist - b.dist).map((s) => s.item);
  } else if (typeof params.seed === "number" && params.seed > 0) {
    const seed = params.seed;
    ordered = scored
      .map((s) => ({ item: s.item, rank: seededRank(s.item.id, seed) }))
      .sort((a, b) => a.rank - b.rank)
      .map((e) => e.item);
  } else {
    ordered = scored.map((s) => s.item);
  }

  const total = ordered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(params.page ?? 1, 1), totalPages);
  const slice = ordered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    items: slice.map((r) => hydrateCatalogRestaurant(r, catalog.municipalityById)),
    total,
    totalCatalog: catalog.restaurants.length,
    page: safePage,
    pageSize,
    totalPages,
    interpreted,
    islandWideCount: total === 0 ? islandWideCount : 0,
  };
}

/**
 * Attaches tag name arrays to a small list of restaurants (Favorites, My Places).
 */
export async function attachTagsToRestaurants(
  supabase: ServerSupabase,
  restaurants: Restaurant[]
): Promise<Restaurant[]> {
  if (restaurants.length === 0) return restaurants;

  const ids = restaurants.map((r) => r.id);
  const [{ data: tagRows }, ...tagLinkBatches] = await Promise.all([
    supabase.from("tags").select("id, name"),
    ...Array.from({ length: Math.ceil(ids.length / 200) }, (_, i) =>
      supabase
        .from("restaurant_tags")
        .select("restaurant_id, tag_id")
        .in("restaurant_id", ids.slice(i * 200, i * 200 + 200))
    ),
  ]);

  const tagNameById = new Map<string, string>();
  for (const t of tagRows ?? []) {
    tagNameById.set(t.id, t.name);
  }

  const tagsByRestaurant = new Map<string, string[]>();
  for (const batch of tagLinkBatches) {
    for (const row of batch.data ?? []) {
      const name = tagNameById.get(row.tag_id);
      if (!name) continue;
      const list = tagsByRestaurant.get(row.restaurant_id);
      if (list) list.push(name);
      else tagsByRestaurant.set(row.restaurant_id, [name]);
    }
  }

  return restaurants.map((r) => ({
    ...r,
    tags: tagsByRestaurant.get(r.id) ?? [],
  }));
}
