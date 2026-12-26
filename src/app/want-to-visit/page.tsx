import Link from "next/link";
import { redirect } from "next/navigation";
import { Bookmark, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { removeWantToVisit } from "@/app/actions/interactions";
import { formatPriceRange } from "@/lib/restaurants";

export default async function WantToVisitPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: items } = await supabase
    .from("want_to_visit")
    .select("*, restaurant:restaurants(id, name, slug, primary_cuisine, price_range, municipality:municipalities(name))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const list = items ?? [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold flex items-center gap-2">
        <Bookmark className="h-7 w-7 text-brand-500" /> Want to Visit
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {list.length} {list.length === 1 ? "restaurant" : "restaurants"} saved to try next.
      </p>

      {list.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">Your Want-to-Visit list is empty.</p>
          <Link href="/explore" className="mt-4 inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
            Browse Restaurants
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {list.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <Link
                  href={`/restaurants/${item.restaurant?.slug}`}
                  className="text-base font-bold hover:text-brand-500"
                >
                  {item.restaurant?.name}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  {item.restaurant?.municipality?.name} • {item.restaurant?.primary_cuisine || "Restaurant"} •{" "}
                  {formatPriceRange(item.restaurant?.price_range)}
                </p>
                {item.notes && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{item.notes}</p>}
                <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase dark:bg-slate-800">
                  {item.priority} priority
                </span>
              </div>
              <form action={removeWantToVisit.bind(null, item.id)}>
                <button
                  type="submit"
                  title="Remove"
                  className="rounded-lg p-1.5 text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}