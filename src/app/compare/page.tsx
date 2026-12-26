import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { StarRating } from "@/components/restaurants/StarRating";
import { formatPriceRange } from "@/lib/restaurants";
import type { Restaurant } from "@/types/database";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const params = await searchParams;
  const ids = (params.ids || "").split(",").filter(Boolean).slice(0, 4);

  const supabase = await createClient();
  const { data } =
    ids.length > 0
      ? await supabase
          .from("restaurants")
          .select("*, municipality:municipalities(id, name, slug, region)")
          .in("id", ids)
      : { data: [] };

  const items = (data ?? []) as Restaurant[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Compare Restaurants</h1>
          <p className="mt-1 text-sm text-slate-500">Side-by-side comparison of your selected spots.</p>
        </div>
        <Link href="/explore" className="text-sm font-semibold text-brand-500 hover:underline">
          ← Back to Explore
        </Link>
      </div>

      {items.length < 2 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">Select at least 2 restaurants on the Explore page to compare them.</p>
          <Link href="/explore" className="mt-4 inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white">
            Go to Explore
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="p-4 text-xs font-semibold uppercase text-slate-400">Field</th>
                {items.map((r) => (
                  <th key={r.id} className="p-4 font-bold text-base">
                    <Link href={`/restaurants/${r.slug}`} className="hover:text-brand-500">
                      {r.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="p-4 font-medium text-slate-500">Municipality</td>
                {items.map((r) => (
                  <td key={r.id} className="p-4">{r.municipality?.name ?? "—"}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-500">Cuisine</td>
                {items.map((r) => (
                  <td key={r.id} className="p-4">{r.primary_cuisine ?? "—"}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-500">Price Range</td>
                {items.map((r) => (
                  <td key={r.id} className="p-4 font-semibold">{formatPriceRange(r.price_range)}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-500">ComePR Rating</td>
                {items.map((r) => (
                  <td key={r.id} className="p-4">
                    <StarRating rating={r.comepr_avg_rating} />
                    <span className="ml-1 text-xs text-slate-400">({r.comepr_review_count})</span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-500">Google Rating</td>
                {items.map((r) => (
                  <td key={r.id} className="p-4">
                    <StarRating rating={r.google_rating} />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-medium text-slate-500">Service Options</td>
                {items.map((r) => (
                  <td key={r.id} className="p-4 text-xs">{r.delivery_options?.join(", ") || "—"}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}