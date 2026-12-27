import { createClient } from "@/lib/supabase/server";
import { MapClient } from "@/components/map/MapClient";
import { getCachedCatalog } from "@/lib/restaurants-server";
import { getCurrentUser } from "@/lib/auth-server";

export default async function MapPage() {
  const [catalog, user] = await Promise.all([getCachedCatalog(), getCurrentUser()]);

  let visitedIds: string[] = [];
  let wantIds: string[] = [];

  if (user) {
    const supabase = await createClient();
    const [{ data: v }, { data: w }] = await Promise.all([
      supabase.from("visits").select("restaurant_id").eq("user_id", user.id),
      supabase.from("want_to_visit").select("restaurant_id").eq("user_id", user.id),
    ]);
    visitedIds = v?.map((x) => x.restaurant_id) ?? [];
    wantIds = w?.map((x) => x.restaurant_id) ?? [];
  }

  return (
    <MapClient
      restaurants={catalog.mapPins}
      municipalities={catalog.municipalities}
      visitedIds={visitedIds}
      wantIds={wantIds}
    />
  );
}
