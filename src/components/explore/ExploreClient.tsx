"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Shuffle,
  RefreshCw,
  MapPin,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Map as MapIcon,
  X,
} from "lucide-react";
import type { Restaurant, Municipality } from "@/types/database";
import { compareByComeprRating, compareByGoogleRating } from "@/lib/restaurants";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";

interface ExploreClientProps {
  restaurants: Restaurant[];
  municipalities: Municipality[];
  cuisines: string[];
  visitedIds: string[];
  favoriteIds: string[];
  wantIds: string[];
}

const PAGE_SIZE = 15;
const NEARBY_RADIUS_MILES = 15;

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

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ExploreClient({
  restaurants,
  municipalities,
  cuisines,
  visitedIds,
  favoriteIds,
  wantIds,
}: ExploreClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [orderedRestaurants, setOrderedRestaurants] = useState<Restaurant[]>(restaurants);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [municipalityId, setMunicipalityId] = useState(
    searchParams.get("municipality") || ""
  );
  const [cuisine, setCuisine] = useState("");
  const [price, setPrice] = useState("");
  const [sort, setSort] = useState("discover");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "visited" | "unvisited" | "favorites" | "want"
  >("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  // Sync if props change
  useEffect(() => {
    setOrderedRestaurants(restaurants);
  }, [restaurants]);

  // Automatically recommend nearby places if location is available
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          if (!searchParams.get("municipality")) {
            setNearbyOnly(true);
          }
        },
        () => {
          // Location declined or unavailable; silently show all of PR
        },
        { timeout: 6000 }
      );
    }
  }, [searchParams]);

  const visitedSet = useMemo(() => new Set(visitedIds), [visitedIds]);
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const wantSet = useMemo(() => new Set(wantIds), [wantIds]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (municipalityId) count++;
    if (cuisine) count++;
    if (price) count++;
    if (statusFilter !== "all") count++;
    if (sort !== "discover") count++;
    return count;
  }, [municipalityId, cuisine, price, statusFilter, sort]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = orderedRestaurants.filter((r) => {
      if (municipalityId && String(r.municipality_id) !== municipalityId) return false;
      if (cuisine && r.primary_cuisine !== cuisine) return false;
      if (price && String(r.price_range) !== price) return false;

      if (statusFilter === "visited" && !visitedSet.has(r.id)) return false;
      if (statusFilter === "unvisited" && visitedSet.has(r.id)) return false;
      if (statusFilter === "favorites" && !favoriteSet.has(r.id)) return false;
      if (statusFilter === "want" && !wantSet.has(r.id)) return false;

      if (nearbyOnly && userCoords && !q && !municipalityId) {
        if (typeof r.latitude !== "number" || typeof r.longitude !== "number") return false;
        const dist = getDistanceMiles(userCoords.lat, userCoords.lng, r.latitude, r.longitude);
        if (dist > NEARBY_RADIUS_MILES) return false;
      }

      if (q) {
        const hay = [
          r.name,
          r.primary_cuisine,
          r.municipality?.name,
          r.description,
          r.address,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    if (sort === "closest" && userCoords) {
      return [...list].sort((a, b) => {
        const dA =
          typeof a.latitude === "number" && typeof a.longitude === "number"
            ? getDistanceMiles(userCoords.lat, userCoords.lng, a.latitude, a.longitude)
            : 9999;
        const dB =
          typeof b.latitude === "number" && typeof b.longitude === "number"
            ? getDistanceMiles(userCoords.lat, userCoords.lng, b.latitude, b.longitude)
            : 9999;
        return dA - dB;
      });
    }
    if (sort === "google_rating") {
      return [...list].sort(compareByGoogleRating);
    }
    if (sort === "comepr_rating") {
      return [...list].sort(compareByComeprRating);
    }
    if (sort === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [
    orderedRestaurants,
    query,
    municipalityId,
    cuisine,
    price,
    sort,
    statusFilter,
    nearbyOnly,
    userCoords,
    visitedSet,
    favoriteSet,
    wantSet,
  ]);

  useEffect(() => {
    setPage(1);
  }, [query, municipalityId, cuisine, price, sort, statusFilter, nearbyOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function handleShowNewPlaces() {
    setSort("discover");
    setOrderedRestaurants((prev) => shuffleArray(prev));
    setPage(1);
  }

  function handleSurpriseMe() {
    const pool = filtered.length > 0 ? filtered : orderedRestaurants;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    router.push(`/restaurants/${pick.slug}`);
  }

  function handleRandomTown() {
    if (municipalities.length === 0) return;
    const pick = municipalities[Math.floor(Math.random() * municipalities.length)];
    setNearbyOnly(false);
    setMunicipalityId(String(pick.id));
  }

  function clearFilters() {
    setQuery("");
    setMunicipalityId("");
    setCuisine("");
    setPrice("");
    setSort("discover");
    setStatusFilter("all");
    setNearbyOnly(false);
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 3
        ? prev
        : [...prev, id]
    );
  }

  const compareRestaurants = restaurants.filter((r) => compareIds.includes(r.id));
  const isShowingNearby = nearbyOnly && userCoords && !query && !municipalityId;

  return (
    <div
      suppressHydrationWarning
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">Explore Restaurants</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Showing <strong className="text-slate-900 dark:text-white">{filtered.length}</strong>{" "}
            {isShowingNearby ? (
              <>
                recommended nearby places{" "}
                <button
                  type="button"
                  onClick={() => setNearbyOnly(false)}
                  className="ml-1 font-semibold text-brand-500 hover:underline"
                >
                  Show all PR
                </button>
              </>
            ) : (
              <>
                of {restaurants.length} places across Puerto Rico
                {userCoords && !query && !municipalityId && (
                  <button
                    type="button"
                    onClick={() => setNearbyOnly(true)}
                    className="ml-2 font-semibold text-brand-500 hover:underline"
                  >
                    Show nearby
                  </button>
                )}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleShowNewPlaces}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4 text-brand-500" /> New Places
          </button>

          <button
            type="button"
            onClick={handleSurpriseMe}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-600 transition-colors"
          >
            <Shuffle className="h-4 w-4" /> Surprise Me
          </button>

          <button
            type="button"
            onClick={handleRandomTown}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <MapPin className="h-4 w-4 text-brand-500" /> Random Town
          </button>

          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setView("grid")}
              title="Grid view"
              className={`rounded-md p-1.5 ${
                view === "grid"
                  ? "bg-brand-500 text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              title="List view"
              className={`rounded-md p-1.5 ${
                view === "list"
                  ? "bg-brand-500 text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <Link
              href="/map"
              title="Map view"
              className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400"
            >
              <MapIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Search + Collapsible Filter Menu */}
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
        {/* Always-visible Search Row */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, dish, town..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className={`inline-flex lg:hidden items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              filtersOpen || activeFilterCount > 0
                ? "border-brand-500 bg-brand-500/10 text-brand-500"
                : "border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Collapsible Filter Controls (hidden on mobile until tapped, always visible on desktop) */}
        <div className={`${filtersOpen ? "block" : "hidden"} lg:block mt-3 space-y-3`}>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={municipalityId}
              onChange={(e) => {
                setMunicipalityId(e.target.value);
                if (e.target.value) setNearbyOnly(false);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Municipalities (78)</option>
              {municipalities.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">All Cuisines</option>
              {cuisines.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Any Price</option>
              <option value="1">$ — Budget</option>
              <option value="2">$$ — Moderate</option>
              <option value="3">$$$ — Upscale</option>
              <option value="4">$$$$ — Fine Dining</option>
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="discover">Recommended</option>
              {userCoords && <option value="closest">Closest to Me</option>}
              <option value="google_rating">Highest Google Rating</option>
              <option value="comepr_rating">Highest ComePR Rating</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>

          {/* Status Pills + Clear */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "All"],
                  ["visited", "Visited"],
                  ["unvisited", "Unvisited"],
                  ["favorites", "Favorites"],
                  ["want", "Want To Visit"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    statusFilter === key
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRandomTown}
                className="inline-flex sm:hidden items-center gap-1 text-xs font-semibold text-brand-500"
              >
                <MapPin className="h-3.5 w-3.5" /> Random Town
              </button>
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compare Bar */}
      {compareRestaurants.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-brand-500">
              Comparing ({compareRestaurants.length}/3):
            </span>
            {compareRestaurants.map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-medium text-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {r.name}
                <button
                  type="button"
                  onClick={() => toggleCompare(r.id)}
                  className="text-slate-400 hover:text-red-500"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="font-semibold text-slate-500 hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {/* Results */}
      {paginated.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">No restaurants match your filters.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : view === "grid" ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {paginated.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              view="grid"
              isVisited={visitedSet.has(restaurant.id)}
              isFavorite={favoriteSet.has(restaurant.id)}
              isWantToVisit={wantSet.has(restaurant.id)}
              compareSelected={compareIds.includes(restaurant.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {paginated.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              view="list"
              isVisited={visitedSet.has(restaurant.id)}
              isFavorite={favoriteSet.has(restaurant.id)}
              isWantToVisit={wantSet.has(restaurant.id)}
              compareSelected={compareIds.includes(restaurant.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            ← Previous
          </button>

          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Page <strong className="text-slate-900 dark:text-white">{page}</strong> of{" "}
            <strong className="text-slate-900 dark:text-white">{totalPages}</strong>
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}