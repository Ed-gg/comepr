import Link from "next/link";
import { redirect } from "next/navigation";
import { Trophy, Repeat, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StarRating } from "@/components/restaurants/StarRating";

export default async function RankingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: reviews }, { data: visits }] = await Promise.all([
    supabase
      .from("reviews")
      .select(
        "rating, title, restaurant:restaurants(id, name, slug, primary_cuisine, municipality:municipalities(name))"
      )
      .eq("user_id", user.id)
      .order("rating", { ascending: false }),
    supabase
      .from("visits")
      .select(
        "restaurant_id, rating, restaurant:restaurants(id, name, slug, primary_cuisine, municipality:municipalities(name))"
      )
      .eq("user_id", user.id),
  ]);

  // Count visits per restaurant
  const visitCounts = new Map<
    string,
    { count: number; name: string; slug: string; town: string; cuisine: string }
  >();
  for (const v of visits ?? []) {
    const r = v.restaurant as unknown as {
      id: string;
      name: string;
      slug: string;
      primary_cuisine: string | null;
      municipality?: { name: string } | null;
    } | null;
    if (!r) continue;
    const prev = visitCounts.get(r.id);
    if (prev) {
      prev.count += 1;
    } else {
      visitCounts.set(r.id, {
        count: 1,
        name: r.name,
        slug: r.slug,
        town: r.municipality?.name || "Puerto Rico",
        cuisine: r.primary_cuisine || "Restaurant",
      });
    }
  }

  const mostVisited = Array.from(visitCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topRated = (reviews ?? []).slice(0, 15);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Trophy className="h-7 w-7 text-amber-400" /> My Personal Rankings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Automatically ranked from your personal ratings and visit history.
        </p>
      </div>

      {/* Top Rated */}
      <section>
        <h2 className="text-xl font-bold mb-4">Top Rated Restaurants</h2>
        {topRated.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
            <p className="font-semibold">No ratings yet.</p>
            <p className="mt-1 text-sm text-slate-500">
              Rate restaurants on their detail page to build your personal top list.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {topRated.map((item, idx) => {
              const r = item.restaurant as unknown as {
                name: string;
                slug: string;
                primary_cuisine: string | null;
                municipality?: { name: string } | null;
              } | null;
              return (
                <div
                  key={`${r?.slug}-${idx}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center gap-4">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                        idx === 0
                          ? "bg-amber-400 text-slate-950"
                          : idx === 1
                          ? "bg-slate-300 text-slate-900"
                          : idx === 2
                          ? "bg-amber-700 text-white"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div>
                      <Link
                        href={`/restaurants/${r?.slug}`}
                        className="text-base font-bold hover:text-brand-500"
                      >
                        {r?.name}
                      </Link>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5">
                        <MapPin className="h-3 w-3 text-brand-500" />
                        {r?.municipality?.name || "Puerto Rico"} • {r?.primary_cuisine || "Restaurant"}
                      </p>
                    </div>
                  </div>
                  <StarRating rating={item.rating} size="md" />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Most Visited */}
      <section>
        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Repeat className="h-5 w-5 text-brand-500" /> Most Visited Spots
        </h2>
        {mostVisited.length === 0 ? (
          <p className="text-sm text-slate-500">Log visits to see your repeat favorites here.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {mostVisited.map((spot, idx) => (
              <Link
                key={spot.slug}
                href={`/restaurants/${spot.slug}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="font-bold">
                    {idx + 1}. {spot.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {spot.town} • {spot.cuisine}
                  </p>
                </div>
                <span className="rounded-full bg-visited-500/15 px-3 py-1 text-xs font-bold text-visited-600 dark:text-visited-400">
                  {spot.count} {spot.count === 1 ? "visit" : "visits"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}