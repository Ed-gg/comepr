import Link from "next/link";
import { Search, MapPin, Sparkles, UtensilsCrossed, Compass, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import { compareByComeprRating } from "@/lib/restaurants";
import { getCachedCatalog } from "@/lib/restaurants-server";
import { getCurrentUser } from "@/lib/auth-server";
import type { Restaurant } from "@/types/database";

export default async function HomePage() {
  const [catalog, user] = await Promise.all([getCachedCatalog(), getCurrentUser()]);

  let visitedIds = new Set<string>();
  let favoriteIds = new Set<string>();
  let wantIds = new Set<string>();

  if (user) {
    const supabase = await createClient();
    const [{ data: visits }, { data: favs }, { data: wants }] = await Promise.all([
      supabase.from("visits").select("restaurant_id").eq("user_id", user.id),
      supabase.from("favorites").select("restaurant_id").eq("user_id", user.id),
      supabase.from("want_to_visit").select("restaurant_id").eq("user_id", user.id),
    ]);
    visitedIds = new Set(visits?.map((v) => v.restaurant_id) ?? []);
    favoriteIds = new Set(favs?.map((f) => f.restaurant_id) ?? []);
    wantIds = new Set(wants?.map((w) => w.restaurant_id) ?? []);
  }

  const municipalityById = new Map(catalog.municipalities.map((m) => [m.id, m]));
  const allRestaurants = catalog.restaurants.slice(0, 24).map((r) => ({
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
    status: "open" as const,
    is_approved: true,
    created_by: null,
    created_at: "",
    municipality: municipalityById.get(r.municipality_id),
  })) as Restaurant[];
  const municipalities = catalog.municipalities;
  const recent = allRestaurants.slice(0, 4);
  const localSpotlight = allRestaurants.filter((r) => r.is_local_business).slice(0, 4);
  const topRated = [...allRestaurants]
    .sort(compareByComeprRating)
    .slice(0, 4);

  const FEATURED_CUISINES = [
    "Puerto Rican",
    "Seafood",
    "BBQ",
    "Italian",
    "Japanese",
    "Mexican",
    "Caribbean",
    "American",
  ];

  const FEATURED_TOWNS = ["San Juan", "Aguadilla", "Aguada", "Rincón", "Mayagüez", "Ponce", "Fajardo", "Luquillo"];
  const featuredMunicipalities = municipalities.filter((m) =>
    FEATURED_TOWNS.includes(m.name)
  );

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-brand-50 via-white to-orange-50/40 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" />
              All 78 Municipalities of Puerto Rico
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Discover your next favorite place to eat in{" "}
              <span className="text-brand-500">Puerto Rico</span>.
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg dark:text-slate-300">
              Track every restaurant you visit, rate dishes, save hidden gems, and keep your personal food journal across the island.
            </p>

            {/* Hero Search Bar */}
            <form
              action="/explore"
              method="GET"
              className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg sm:flex-row dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex flex-1 items-center gap-2 px-3">
                <Search className="h-5 w-5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  name="q"
                  placeholder='Try "pizza in san juan", "tacos en aguadilla", or "ramen"...'
                  className="w-full bg-transparent py-2.5 text-sm focus:outline-none dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-brand-500 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-600 transition-colors"
              >
                Search
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>Try:</span>
              {[
                "pizza in san juan",
                "tacos en dorado",
                "best seafood in ponce",
                "cheap brunch in aguada",
              ].map((example) => (
                <Link
                  key={example}
                  href={`/explore?q=${encodeURIComponent(example)}`}
                  className="rounded-full bg-white/80 px-2.5 py-1 font-medium text-slate-600 ring-1 ring-slate-200 transition-colors hover:bg-brand-500/10 hover:text-brand-600 hover:ring-brand-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700 dark:hover:text-brand-400"
                >
                  {example}
                </Link>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                <Compass className="h-4 w-4 text-brand-500" />
                Browse Catalog
              </Link>
              <Link
                href="/map"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                <MapPin className="h-4 w-4 text-brand-500" />
                Interactive PR Map
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:px-8">
        {/* Explore by Cuisine */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-bold">Explore by Cuisine</h2>
            <Link href="/explore" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-500 hover:underline">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {FEATURED_CUISINES.map((cuisine) => (
              <Link
                key={cuisine}
                href={`/explore?cuisine=${encodeURIComponent(cuisine)}`}
                className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-center text-sm font-semibold transition-all hover:border-brand-400 hover:text-brand-500 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <UtensilsCrossed className="h-5 w-5 text-brand-500" />
                <span className="line-clamp-1">{cuisine}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Puerto Rican Local Business Spotlight */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-2xl font-bold">Local Puerto Rico Spotlight</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Celebrating homegrown fondas, kioskos, bakeries, and local businesses.
              </p>
            </div>
            <Link href="/explore" className="text-sm font-semibold text-brand-500 hover:underline">
              Explore all
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {localSpotlight.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isVisited={visitedIds.has(restaurant.id)}
                isFavorite={favoriteIds.has(restaurant.id)}
                isWantToVisit={wantIds.has(restaurant.id)}
              />
            ))}
          </div>
        </section>

        {/* Explore by Municipality */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-bold">Explore by Municipality</h2>
            <Link href="/tracker" className="text-sm font-semibold text-brand-500 hover:underline">
              Open 78-Municipality Tracker
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {featuredMunicipalities.map((m) => (
              <Link
                key={m.id}
                href={`/explore?municipality=${encodeURIComponent(m.slug)}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold transition-all hover:border-brand-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <span>{m.name}</span>
                <span className="text-xs font-normal text-slate-400">{m.region}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Highest Rated on ComePR */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-bold">Highest-Rated &amp; Featured</h2>
            <Link href="/explore?sort=highest_rated" className="text-sm font-semibold text-brand-500 hover:underline">
              See ranking
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {topRated.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isVisited={visitedIds.has(restaurant.id)}
                isFavorite={favoriteIds.has(restaurant.id)}
                isWantToVisit={wantIds.has(restaurant.id)}
              />
            ))}
          </div>
        </section>

        {/* Recently Added */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-bold">Recently Added</h2>
            <Link href="/restaurants/new" className="text-sm font-semibold text-brand-500 hover:underline">
              + Add a restaurant
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recent.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isVisited={visitedIds.has(restaurant.id)}
                isFavorite={favoriteIds.has(restaurant.id)}
                isWantToVisit={wantIds.has(restaurant.id)}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}