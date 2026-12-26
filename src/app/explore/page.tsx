import { createClient } from "@/lib/supabase/server";
import { ExploreClient } from "@/components/explore/ExploreClient";
import type { Restaurant, Municipality } from "@/types/database";

async function fetchAllRestaurants(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<Restaurant[]> {
  const all: Restaurant[] = [];
  const batchSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("restaurants")
      .select("*, municipality:municipalities(id, name, slug, region, latitude, longitude)")
      .eq("is_approved", true)
      .order("created_at", { ascending: false })
      .range(from, from + batchSize - 1);

    if (error || !data || data.length === 0) break;
    all.push(...(data as Restaurant[]));
    if (data.length < batchSize) break;
    from += batchSize;
  }

  return all;
}

export default async function ExplorePage() {
  const supabase = await createClient();

  const [
    restaurants,
    { data: municipalities },
    {
      data: { user },
    },
  ] = await Promise.all([
    fetchAllRestaurants(supabase),
    supabase
      .from("municipalities")
      .select("id, name, slug, region, latitude, longitude")
      .order("name"),
    supabase.auth.getUser(),
  ]);

  let visitedIds: string[] = [];
  let favoriteIds: string[] = [];
  let wantIds: string[] = [];

  if (user) {
    const [{ data: visits }, { data: favorites }, { data: wants }] = await Promise.all([
      supabase.from("visits").select("restaurant_id").eq("user_id", user.id),
      supabase.from("favorites").select("restaurant_id").eq("user_id", user.id),
      supabase.from("want_to_visit").select("restaurant_id").eq("user_id", user.id),
    ]);

    visitedIds = Array.from(new Set((visits ?? []).map((v) => v.restaurant_id)));
    favoriteIds = (favorites ?? []).map((f) => f.restaurant_id);
    wantIds = (wants ?? []).map((w) => w.restaurant_id);
  }

  const cuisines = Array.from(
    new Set(
      restaurants
        .map((r) => r.primary_cuisine)
        .filter((c): c is string => Boolean(c && c.trim()))
    )
  ).sort();

  return (
    <ExploreClient
      restaurants={restaurants}
      municipalities={(municipalities ?? []) as Municipality[]}
      cuisines={cuisines}
      visitedIds={visitedIds}
      favoriteIds={favoriteIds}
      wantIds={wantIds}
    />
  );
}