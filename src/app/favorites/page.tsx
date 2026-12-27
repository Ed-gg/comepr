import Link from "next/link";
import { redirect } from "next/navigation";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import { attachTagsToRestaurants } from "@/lib/restaurants-server";
import type { Restaurant } from "@/types/database";

export default async function FavoritesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("favorites")
    .select(
      "restaurant:restaurants(*, municipality:municipalities(id, name, slug, region, latitude, longitude))"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const restaurants = await attachTagsToRestaurants(
    supabase,
    (data ?? [])
      .map((row) => row.restaurant)
      .filter(Boolean) as unknown as Restaurant[]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold flex items-center gap-2.5">
          <Heart className="h-7 w-7 text-brand-500" />
          My Favorites
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {restaurants.length} saved {restaurants.length === 1 ? "place" : "places"}
        </p>
      </div>

      {restaurants.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">You haven&apos;t favorited any restaurants yet.</p>
          <Link
            href="/explore"
            className="mt-4 inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Explore Restaurants
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((restaurant) => (
            <RestaurantCard key={restaurant.id} restaurant={restaurant} isFavorite />
          ))}
        </div>
      )}
    </div>
  );
}