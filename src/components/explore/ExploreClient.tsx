"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  UtensilsCrossed,
  DollarSign,
  ArrowUpDown,
  Loader2,
  Sparkles,
  Star,
} from "lucide-react";
import type { Restaurant, Municipality } from "@/types/database";
import { NEARBY_RADIUS_MILES, type ParsedSearchQuery } from "@/lib/restaurants";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import { FilterDropdown, type FilterDropdownOption } from "@/components/ui/FilterDropdown";

interface ExploreClientProps {
  initialItems: Restaurant[];
  initialTotal: number;
  initialTotalPages: number;
  initialPage: number;
  totalCatalog: number;
  municipalities: Municipality[];
  municipalityCounts: Record<number, number>;
  cuisines: string[];
  tagCounts: Record<string, number>;
  visitedIds: string[];
  favoriteIds: string[];
  wantIds: string[];
  initialInterpreted?: ParsedSearchQuery | null;
  initialIslandWideCount?: number;
  initialCoords?: { lat: number; lng: number } | null;
  initialFilters: {
    q: string;
    municipalityId: string;
    cuisine: string;
    price: string;
    sort: string;
  };
}

const CUISINE_GROUP_SET = new Set([
  "Puerto Rican",
  "Caribbean",
  "Latin American",
  "Mexican",
  "Tacos",
  "Japanese",
  "Ramen",
  "Sushi",
  "Chinese",
  "Korean",
  "Asian",
  "Italian",
  "Pizza",
  "American",
  "Burgers",
  "BBQ",
  "Seafood",
  "Steaks",
  "Spanish",
  "Tapas",
  "Cuban",
  "Dominican",
  "Colombian",
  "Venezuelan",
  "Peruvian",
  "Argentinian",
  "Mediterranean",
  "French",
  "Greek",
  "German",
  "Fusion",
]);

const FOOD_DRINK_GROUP_SET = new Set([
  "Bakery",
  "Coffee",
  "Cafe",
  "Brunch",
  "Breakfast",
  "Lunch",
  "Dinner",
  "Desserts",
  "Ice Cream",
  "Pastries",
  "Chicken",
  "Wings",
  "Sandwiches",
  "Soup",
  "Deli",
  "Fast Food",
  "Food Truck",
  "Street Food",
  "Chinchorro",
  "Bar & Grill",
  "Bar",
  "Cocktails",
  "Sports Bar",
  "Brewery",
  "Wine Bar",
  "Gastropub",
  "Bistro",
  "Cafeteria",
  "Kiosk",
  "Buffet",
]);

const QUICK_PICK_TAGS = [
  "Puerto Rican",
  "Tacos",
  "Ramen",
  "Pizza",
  "Seafood",
  "Brunch",
  "Coffee",
  "Bakery",
];

const QUICK_PICK_TOWNS = ["San Juan", "Aguada", "Aguadilla", "Rincón", "Mayagüez", "Ponce"];

function getTagGroup(tag: string): string {
  if (CUISINE_GROUP_SET.has(tag)) return "Cuisines";
  if (FOOD_DRINK_GROUP_SET.has(tag)) return "Food & Drink";
  return "Vibes & Features";
}

export function ExploreClient({
  initialItems,
  initialTotal,
  initialTotalPages,
  initialPage,
  totalCatalog,
  municipalities,
  municipalityCounts,
  cuisines,
  tagCounts,
  visitedIds,
  favoriteIds,
  wantIds,
  initialInterpreted = null,
  initialIslandWideCount = 0,
  initialCoords = null,
  initialFilters,
}: ExploreClientProps) {
  const router = useRouter();

  const [items, setItems] = useState<Restaurant[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [page, setPage] = useState(initialPage);
  const [interpreted, setInterpreted] = useState<ParsedSearchQuery | null>(initialInterpreted);
  const [islandWideCount, setIslandWideCount] = useState(initialIslandWideCount);
  const [loading, setLoading] = useState(false);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(initialCoords);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [query, setQuery] = useState(initialFilters.q);
  const [debouncedQuery, setDebouncedQuery] = useState(initialFilters.q);
  const [municipalityId, setMunicipalityId] = useState(initialFilters.municipalityId);
  const [cuisine, setCuisine] = useState(initialFilters.cuisine);
  const [price, setPrice] = useState(initialFilters.price);
  const [sort, setSort] = useState(initialFilters.sort);
  const [seed, setSeed] = useState(0);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "visited" | "unvisited" | "favorites" | "want"
  >("all");
  const [view, setView] = useState<"grid" | "list">("grid");

  const didMountRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  // Sync SSR props if navigated to /explore with new URL params
  useEffect(() => {
    setItems(initialItems);
    setTotal(initialTotal);
    setTotalPages(initialTotalPages);
    setPage(initialPage);
    setInterpreted(initialInterpreted);
    setIslandWideCount(initialIslandWideCount);
    setQuery(initialFilters.q);
    setDebouncedQuery(initialFilters.q);
    setMunicipalityId(initialFilters.municipalityId);
    setCuisine(initialFilters.cuisine);
    setPrice(initialFilters.price);
    setSort(initialFilters.sort);
  }, [
    initialItems,
    initialTotal,
    initialTotalPages,
    initialPage,
    initialInterpreted,
    initialIslandWideCount,
    initialFilters.q,
    initialFilters.municipalityId,
    initialFilters.cuisine,
    initialFilters.price,
    initialFilters.sort,
  ]);

  // Debounce search typing slightly so requests stay snappy
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery((prev) => {
        if (prev !== query) setPage(1);
        return query;
      });
    }, 180);
    return () => window.clearTimeout(t);
  }, [query]);

  // Automatically recommend nearby places if location is available and no filter params were passed
  useEffect(() => {
    if (initialCoords) return;
    const hasFilterParams = Boolean(
      initialFilters.q ||
        initialFilters.municipalityId ||
        initialFilters.cuisine ||
        initialFilters.price ||
        (initialFilters.sort && initialFilters.sort !== "discover")
    );
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setLocationDenied(false);
          if (!hasFilterParams) {
            setNearbyOnly(true);
          }
        },
        () => {
          setLocationDenied(true);
        },
        { timeout: 6000 }
      );
    }
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function requestLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    setLocating(true);
    setLocationDenied(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocationDenied(true);
        setLocating(false);
      },
      { timeout: 6000 }
    );
  }

  // Build API query string helper
  function buildApiParams(overrides?: { page?: number; random?: boolean }) {
    const sp = new URLSearchParams();
    if (debouncedQuery.trim()) sp.set("q", debouncedQuery.trim());
    if (municipalityId) sp.set("municipality", municipalityId);
    if (cuisine) sp.set("cuisine", cuisine);
    if (price) sp.set("price", price);
    if (sort && sort !== "discover") sp.set("sort", sort);
    if (statusFilter !== "all") sp.set("status", statusFilter);
    if (seed > 0) sp.set("seed", String(seed));
    if (nearbyOnly && userCoords && !debouncedQuery.trim() && !municipalityId && !cuisine) {
      sp.set("nearby", "1");
    }
    if (userCoords) {
      sp.set("lat", String(userCoords.lat));
      sp.set("lng", String(userCoords.lng));
    }
    if (overrides?.random) {
      sp.set("random", "1");
    } else {
      sp.set("page", String(overrides?.page ?? page));
    }
    return sp;
  }

  // Fetch filtered/paginated results from /api/restaurants whenever controls change
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const sp = buildApiParams();
    setLoading(true);

    fetch(`/api/restaurants?${sp.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load restaurants");
        return res.json();
      })
      .then((data) => {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        setTotalPages(data.totalPages ?? 1);
        setPage(data.page ?? 1);
        setInterpreted(data.interpreted ?? null);
        setIslandWideCount(data.islandWideCount ?? 0);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          console.error(err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    debouncedQuery,
    municipalityId,
    cuisine,
    price,
    sort,
    statusFilter,
    page,
    seed,
    nearbyOnly,
    userCoords,
  ]);

  const visitedSet = useMemo(() => new Set(visitedIds), [visitedIds]);
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const wantSet = useMemo(() => new Set(wantIds), [wantIds]);

  const municipalityOptions = useMemo<FilterDropdownOption[]>(
    () =>
      municipalities.map((m) => ({
        value: String(m.id),
        label: m.name,
        sublabel: m.region,
        count: municipalityCounts[m.id] ?? 0,
      })),
    [municipalities, municipalityCounts]
  );

  const quickPickMunicipalityIds = useMemo(
    () =>
      municipalities
        .filter((m) => QUICK_PICK_TOWNS.includes(m.name))
        .map((m) => String(m.id)),
    [municipalities]
  );

  const cuisineOptions = useMemo<FilterDropdownOption[]>(() => {
    const groupOrder = new Map([
      ["Cuisines", 0],
      ["Food & Drink", 1],
      ["Vibes & Features", 2],
    ]);
    return cuisines
      .map((tag) => ({
        value: tag,
        label: tag,
        group: getTagGroup(tag),
        count: tagCounts[tag] ?? 0,
      }))
      .filter((opt) => opt.count > 0)
      .sort((a, b) => {
        const gDiff = (groupOrder.get(a.group) ?? 9) - (groupOrder.get(b.group) ?? 9);
        if (gDiff !== 0) return gDiff;
        return a.label.localeCompare(b.label);
      });
  }, [cuisines, tagCounts]);

  const priceOptions = useMemo<FilterDropdownOption[]>(
    () => [
      { value: "1", label: "$ — Budget" },
      { value: "2", label: "$$ — Moderate" },
      { value: "3", label: "$$$ — Upscale" },
      { value: "4", label: "$$$$ — Fine Dining" },
    ],
    []
  );

  const sortOptions = useMemo<FilterDropdownOption[]>(() => {
    const opts: FilterDropdownOption[] = [{ value: "discover", label: "Recommended" }];
    if (userCoords) opts.push({ value: "closest", label: "Closest to Me" });
    opts.push(
      { value: "google_rating", label: "Highest Rated" },
      { value: "name", label: "Name (A–Z)" }
    );
    return opts;
  }, [userCoords]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (municipalityId) count++;
    if (cuisine) count++;
    if (price) count++;
    if (statusFilter !== "all") count++;
    if (sort !== "discover") count++;
    return count;
  }, [municipalityId, cuisine, price, statusFilter, sort]);

  function handleShowNewPlaces() {
    setSort("discover");
    setSeed((prev) => (prev > 0 ? prev + 1 : Math.floor(Math.random() * 100000) + 1));
    setPage(1);
  }

  async function handleSurpriseMe() {
    const sp = buildApiParams({ random: true });
    try {
      const res = await fetch(`/api/restaurants?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.randomSlug) {
        router.push(`/restaurants/${data.randomSlug}`);
      }
    } catch (err) {
      console.error(err);
    }
  }

  function handleRandomTown() {
    if (municipalities.length === 0) return;
    const pick = municipalities[Math.floor(Math.random() * municipalities.length)];
    setNearbyOnly(false);
    setMunicipalityId(String(pick.id));
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setDebouncedQuery("");
    setMunicipalityId("");
    setCuisine("");
    setPrice("");
    setSort("discover");
    setSeed(0);
    setStatusFilter("all");
    setNearbyOnly(false);
    setPage(1);
  }

  const isShowingNearby = nearbyOnly && userCoords && !query && !municipalityId && !cuisine;
  const isNearMeSearch = Boolean(interpreted?.nearMe && userCoords && !municipalityId && !interpreted?.municipalityId);
  const isTownRadiusSearch = Boolean(interpreted?.municipalityName && !municipalityId);

  return (
    <div
      suppressHydrationWarning
      className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">Explore Restaurants</h1>
          {(isNearMeSearch ||
            isTownRadiusSearch ||
            isShowingNearby ||
            (userCoords && !query && !municipalityId && !cuisine)) && (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {isNearMeSearch ? (
                <>Within {NEARBY_RADIUS_MILES} mi of you</>
              ) : isTownRadiusSearch ? (
                <>
                  In &amp; within {NEARBY_RADIUS_MILES} mi of {interpreted!.municipalityName}
                </>
              ) : isShowingNearby ? (
                <>
                  Recommended nearby{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setNearbyOnly(false);
                      setPage(1);
                    }}
                    className="ml-1 font-semibold text-brand-500 hover:underline"
                  >
                    Show all PR
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNearbyOnly(true);
                    setPage(1);
                  }}
                  className="font-semibold text-brand-500 hover:underline"
                >
                  Show nearby
                </button>
              )}
            </p>
          )}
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
              placeholder="Search restaurants, cuisines, or towns..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-9 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {loading ? (
              <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-brand-500" />
            ) : query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setDebouncedQuery("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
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

        {/* Smart parsed pills (plus location prompt for "near me" when coords are unavailable) */}
        {interpreted?.isNatural && interpreted.labels.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-brand-500" /> Searching:
            </span>
            {interpreted.labels.map((item, idx) => (
              <span
                key={`${item.type}-${idx}`}
                className="inline-flex items-center gap-1 rounded-full bg-brand-500/10 px-2.5 py-0.5 font-semibold text-brand-600 dark:text-brand-400"
              >
                {item.type === "town" && <MapPin className="h-3 w-3" />}
                {item.type === "sort" && <Star className="h-3 w-3" />}
                {item.type === "price" && <DollarSign className="h-3 w-3" />}
                {item.type === "query" && <UtensilsCrossed className="h-3 w-3" />}
                {item.label}
              </span>
            ))}
            {interpreted.nearMe && !userCoords && !municipalityId && !interpreted.municipalityId && (
              <button
                type="button"
                onClick={requestLocation}
                disabled={locating}
                className="inline-flex items-center gap-1 rounded-full border border-brand-300 bg-white px-2.5 py-0.5 font-semibold text-brand-600 transition-colors hover:bg-brand-50 disabled:opacity-60 dark:border-brand-800 dark:bg-slate-950 dark:text-brand-400 dark:hover:bg-brand-950/40"
              >
                {locating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <MapPin className="h-3 w-3" />
                )}
                {locationDenied ? "Location blocked — retry" : "Enable location"}
              </button>
            )}
          </div>
        )}

        {/* Collapsible Filter Controls */}
        <div className={`${filtersOpen ? "block" : "hidden"} lg:block mt-3 space-y-3`}>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <FilterDropdown
              value={municipalityId}
              onChange={(val) => {
                setMunicipalityId(val);
                if (val) setNearbyOnly(false);
                setPage(1);
              }}
              options={municipalityOptions}
              placeholder="All Towns (78)"
              allLabel="All Towns (78)"
              searchPlaceholder="Search town or region..."
              quickPicks={quickPickMunicipalityIds}
              icon={<MapPin className="h-4 w-4" />}
            />

            <FilterDropdown
              value={cuisine}
              onChange={(val) => {
                setCuisine(val);
                setPage(1);
              }}
              options={cuisineOptions}
              placeholder="Cuisine & Tags"
              allLabel="All Cuisines & Tags"
              searchPlaceholder="Search tacos, ramen, brunch..."
              quickPicks={QUICK_PICK_TAGS}
              icon={<UtensilsCrossed className="h-4 w-4" />}
            />

            <FilterDropdown
              value={price}
              onChange={(val) => {
                setPrice(val);
                setPage(1);
              }}
              options={priceOptions}
              placeholder="Any Price"
              allLabel="Any Price"
              searchable={false}
              icon={<DollarSign className="h-4 w-4" />}
            />

            <FilterDropdown
              value={sort}
              onChange={(val) => {
                setSort(val || "discover");
                setPage(1);
              }}
              options={sortOptions}
              placeholder="Recommended"
              searchable={false}
              align="right"
              icon={<ArrowUpDown className="h-4 w-4" />}
            />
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
                  onClick={() => {
                    setStatusFilter(key);
                    setPage(1);
                  }}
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
                onClick={clearFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          {interpreted && (interpreted.municipalityName || interpreted.nearMe) && islandWideCount > 0 ? (
            <>
              <p className="font-semibold">
                No {interpreted.foodQuery || "matching"} spots found{" "}
                {interpreted.municipalityName
                  ? `within ${NEARBY_RADIUS_MILES} mi of ${interpreted.municipalityName}`
                  : `within ${NEARBY_RADIUS_MILES} mi of you`}{" "}
                yet.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextQ = interpreted.foodQuery || "";
                    setQuery(nextQ);
                    setDebouncedQuery(nextQ);
                    setMunicipalityId("");
                    setPage(1);
                  }}
                  className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                >
                  View {islandWideCount} across Puerto Rico
                </button>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Reset Filters
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="font-semibold">No restaurants match your filters.</p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white"
              >
                Reset Filters
              </button>
            </>
          )}
        </div>
      ) : view === "grid" ? (
        <div
          className={`mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 transition-opacity duration-150 ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          {items.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              view="grid"
              isVisited={visitedSet.has(restaurant.id)}
              isFavorite={favoriteSet.has(restaurant.id)}
              isWantToVisit={wantSet.has(restaurant.id)}
            />
          ))}
        </div>
      ) : (
        <div
          className={`mt-6 space-y-4 transition-opacity duration-150 ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          {items.map((restaurant) => (
            <RestaurantCard
              key={restaurant.id}
              restaurant={restaurant}
              view="list"
              isVisited={visitedSet.has(restaurant.id)}
              isFavorite={favoriteSet.has(restaurant.id)}
              isWantToVisit={wantSet.has(restaurant.id)}
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1 || loading}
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
            disabled={page >= totalPages || loading}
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
