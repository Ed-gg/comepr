import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Calendar } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StarRating } from "@/components/restaurants/StarRating";

export default async function VisitedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: visits } = await supabase
    .from("visits")
    .select("*, restaurant:restaurants(id, name, slug, primary_cuisine, price_range, municipality:municipalities(name))")
    .eq("user_id", user.id)
    .order("visited_at", { ascending: false });

  const allVisits = visits ?? [];
  const uniqueRestaurants = new Set(allVisits.map((v) => v.restaurant_id)).size;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-visited-500 text-white">
              <Check className="h-5 w-5" />
            </span>
            My Visited Restaurants
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {uniqueRestaurants} unique places • {allVisits.length} total visits logged
          </p>
        </div>
        <Link href="/explore" className="text-sm font-semibold text-brand-500 hover:underline">
          + Explore more places
        </Link>
      </div>

      {allVisits.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">You haven&apos;t logged any visits yet.</p>
          <Link href="/explore" className="mt-4 inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
            Find a restaurant
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {allVisits.map((v) => (
            <div
              key={v.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <Link
                  href={`/restaurants/${v.restaurant?.slug}`}
                  className="text-base font-bold hover:text-brand-500"
                >
                  {v.restaurant?.name}
                </Link>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> {v.visited_at}
                  </span>
                  {v.restaurant?.municipality?.name && <span>• {v.restaurant.municipality.name}</span>}
                  {v.estimated_spend !== null && <span>• ${Number(v.estimated_spend).toFixed(2)}</span>}
                  {v.companions && <span>• with {v.companions}</span>}
                </p>
              </div>
              <StarRating rating={v.rating} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}