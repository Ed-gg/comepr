import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MyPlacesClient } from "@/components/my-places/MyPlacesClient";
import { attachTagsToRestaurants } from "@/lib/restaurants-server";
import type { JournalEntryItem } from "@/components/journal/JournalClient";
import type { Restaurant } from "@/types/database";

export default async function MyPlacesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: journal }, { data: visits }, { data: want }, { data: favs }] =
    await Promise.all([
      supabase
        .from("food_journal_entries")
        .select(
          "id, visit_date, rating, experience, price_paid, companions, private_notes, is_public, restaurant:restaurants(id, name, slug, primary_cuisine, municipality:municipalities(name))"
        )
        .eq("user_id", user.id)
        .order("visit_date", { ascending: false }),
      supabase
        .from("visits")
        .select(
          "id, visited_at, rating, estimated_spend, companions, restaurant:restaurants(name, slug, municipality:municipalities(name))"
        )
        .eq("user_id", user.id)
        .order("visited_at", { ascending: false }),
      supabase
        .from("want_to_visit")
        .select(
          "id, priority, notes, restaurant:restaurants(name, slug, primary_cuisine, municipality:municipalities(name))"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("favorites")
        .select(
          "restaurant:restaurants(*, municipality:municipalities(id, name, slug, region, latitude, longitude))"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const favorites = await attachTagsToRestaurants(
    supabase,
    (favs ?? [])
      .map((f) => f.restaurant)
      .filter(Boolean) as unknown as Restaurant[]
  );

  return (
    <MyPlacesClient
      journalEntries={(journal ?? []) as unknown as JournalEntryItem[]}
      visits={(visits ?? []) as never[]}
      wantList={(want ?? []) as never[]}
      favorites={favorites}
    />
  );
}