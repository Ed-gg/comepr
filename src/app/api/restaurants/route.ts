import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getCachedCatalog, queryCatalog } from "@/lib/restaurants-server";

const ALLOWED_STATUSES = new Set(["all", "visited", "unvisited", "favorites", "want"]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const q = searchParams.get("q") || "";
  const municipality = searchParams.get("municipality") || "";
  const cuisine = searchParams.get("cuisine") || "";
  const price = searchParams.get("price") || "";
  const sort = searchParams.get("sort") || "discover";
  const statusRaw = searchParams.get("status") || "all";
  const status = (ALLOWED_STATUSES.has(statusRaw) ? statusRaw : "all") as
    | "all"
    | "visited"
    | "unvisited"
    | "favorites"
    | "want";
  const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
  const seedRaw = Number(searchParams.get("seed") || 0);
  const seed = Number.isFinite(seedRaw) && seedRaw > 0 ? Math.floor(seedRaw) : 0;
  const nearby = searchParams.get("nearby") === "1";
  const latRaw = searchParams.get("lat");
  const lngRaw = searchParams.get("lng");
  const lat = latRaw !== null && latRaw !== "" && Number.isFinite(Number(latRaw)) ? Number(latRaw) : null;
  const lng = lngRaw !== null && lngRaw !== "" && Number.isFinite(Number(lngRaw)) ? Number(lngRaw) : null;
  const random = searchParams.get("random") === "1";

  const catalog = await getCachedCatalog();

  let visitedIds: Set<string> | undefined;
  let favoriteIds: Set<string> | undefined;
  let wantIds: Set<string> | undefined;

  // Only hit Supabase auth & user lists when filtering by personal status
  if (status !== "all") {
    const user = await getCurrentUser();
    if (user) {
      const supabase = await createClient();
      if (status === "visited" || status === "unvisited") {
        const { data } = await supabase
          .from("visits")
          .select("restaurant_id")
          .eq("user_id", user.id);
        visitedIds = new Set((data ?? []).map((v) => v.restaurant_id));
      } else if (status === "favorites") {
        const { data } = await supabase
          .from("favorites")
          .select("restaurant_id")
          .eq("user_id", user.id);
        favoriteIds = new Set((data ?? []).map((f) => f.restaurant_id));
      } else if (status === "want") {
        const { data } = await supabase
          .from("want_to_visit")
          .select("restaurant_id")
          .eq("user_id", user.id);
        wantIds = new Set((data ?? []).map((w) => w.restaurant_id));
      }
    } else {
      visitedIds = new Set();
      favoriteIds = new Set();
      wantIds = new Set();
    }
  }

  const result = queryCatalog(catalog, {
    q,
    municipality,
    cuisine,
    price,
    sort,
    status,
    page,
    pageSize: 15,
    seed,
    nearby,
    lat,
    lng,
    random,
    visitedIds,
    favoriteIds,
    wantIds,
  });

  return NextResponse.json(result, {
    headers:
      status === "all" && !random
        ? { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" }
        : { "Cache-Control": "no-store" },
  });
}
