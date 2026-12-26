import { redirect } from "next/navigation";
import { BarChart3, MapPin, Utensils, DollarSign, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StatsCharts } from "@/components/stats/StatsCharts";

export default async function StatsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: visits }, { data: reviews }] = await Promise.all([
    supabase
      .from("visits")
      .select(
        "visited_at, estimated_spend, restaurant_id, restaurant:restaurants(primary_cuisine, municipality_id)"
      )
      .eq("user_id", user.id),
    supabase.from("reviews").select("rating").eq("user_id", user.id),
  ]);

  const allVisits = visits ?? [];
  const allReviews = reviews ?? [];

  const uniquePlaces = new Set(allVisits.map((v) => v.restaurant_id)).size;
  const uniqueTowns = new Set(
    allVisits
      .map((v) => (v.restaurant as unknown as { municipality_id: string | null } | null)?.municipality_id)
      .filter(Boolean)
  ).size;

  const totalSpend = allVisits.reduce((sum, v) => sum + (Number(v.estimated_spend) || 0), 0);
  const avgRating =
    allReviews.length > 0
      ? allReviews.reduce((sum, r) => sum + Number(r.rating), 0) / allReviews.length
      : null;

  // Monthly visits aggregation
  const monthMap = new Map<string, number>();
  const cuisineMap = new Map<string, number>();

  for (const v of allVisits) {
    const m = v.visited_at.slice(0, 7);
    monthMap.set(m, (monthMap.get(m) ?? 0) + 1);
    const cuisine =
      (v.restaurant as unknown as { primary_cuisine: string | null } | null)?.primary_cuisine ||
      "Other";
    cuisineMap.set(cuisine, (cuisineMap.get(cuisine) ?? 0) + 1);
  }

  const monthlyVisits = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([label, count]) => ({ label, count }));

  const topCuisines = Array.from(cuisineMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([label, count]) => ({ label, count }));

  const ratingBuckets = [1, 2, 3, 4, 5].map((star) => ({
    label: `${star}★`,
    count: allReviews.filter((r) => Math.round(Number(r.rating)) === star).length,
  }));

  const townPct = Math.round((uniqueTowns / 78) * 100);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <BarChart3 className="h-7 w-7 text-brand-500" /> Statistics Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Your personal Puerto Rico dining analytics.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase text-slate-400 flex items-center gap-1.5">
            <Utensils className="h-3.5 w-3.5 text-brand-500" /> Unique Places
          </p>
          <p className="mt-2 text-3xl font-extrabold">{uniquePlaces}</p>
          <p className="text-xs text-slate-500">{allVisits.length} total visits</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase text-slate-400 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-visited-500" /> Towns Explored
          </p>
          <p className="mt-2 text-3xl font-extrabold">
            {uniqueTowns} <span className="text-base font-medium text-slate-400">/ 78</span>
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-1.5 rounded-full bg-visited-500"
              style={{ width: `${townPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase text-slate-400 flex items-center gap-1.5">
            <DollarSign className="h-3.5 w-3.5 text-emerald-500" /> Logged Spend
          </p>
          <p className="mt-2 text-3xl font-extrabold">${totalSpend.toFixed(0)}</p>
          <p className="text-xs text-slate-500">Across all visits</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase text-slate-400 flex items-center gap-1.5">
            <Star className="h-3.5 w-3.5 text-amber-400" /> Avg Rating
          </p>
          <p className="mt-2 text-3xl font-extrabold">
            {avgRating !== null ? avgRating.toFixed(2) : "—"}
          </p>
          <p className="text-xs text-slate-500">{allReviews.length} reviews</p>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <StatsCharts
        monthlyVisits={monthlyVisits}
        topCuisines={topCuisines}
        ratingDistribution={ratingBuckets}
      />
    </div>
  );
}