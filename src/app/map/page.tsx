import { createClient } from "@/lib/supabase/server";
import { MapClient } from "@/components/map/MapClient";
import type { Restaurant, Municipality } from "@/types/database";

export default async function MapPage() {
  const supabase = await createClient();

  const [
    { data: restaurants },
    { data: municipalities },
    {
      data: { user },
    },
  ] = await Promise.all([
    supabase
      .from("restaurants")
      .select("*, municipality:municipalities(id, name, slug, region, latitude, longitude)")
      .eq("is_approved", true),
    supabase
      .from("municipalities")
      .select("id, name, slug, region, latitude, longitude")
      .order("name"),
    supabase.auth.getUser(),
  ]);

  let visitedIds: string[] = [];
  let wantIds: string[] = [];

  if (user) {
    const [{ data: v }, { data: w }] = await Promise.all([
      supabase.from("visits").select("restaurant_id").eq("user_id", user.id),
      supabase.from("want_to_visit").select("restaurant_id").eq("user_id", user.id),
    ]);
    visitedIds = v?.map((x) => x.restaurant_id) ?? [];
    wantIds = w?.map((x) => x.restaurant_id) ?? [];
  }

  return (
    <MapClient
      restaurants={(restaurants ?? []) as Restaurant[]}
      municipalities={(municipalities ?? []) as Municipality[]}
      visitedIds={visitedIds}
      wantIds={wantIds}
    />
  );
}