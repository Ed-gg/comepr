import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderHeart, Globe, Lock, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { removeFromCollection } from "@/app/actions/interactions";
import { attachTagsToRestaurants } from "@/lib/restaurants-server";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import type { Restaurant } from "@/types/database";

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: list } = await supabase
    .from("custom_lists")
    .select("id, user_id, title, slug, description, is_public")
    .eq("slug", slug)
    .maybeSingle();

  if (!list) {
    notFound();
  }

  const isOwner = Boolean(user && user.id === list.user_id);

  const { data: listItems } = await supabase
    .from("list_items")
    .select(
      "id, restaurant_id, note, restaurant:restaurants(*, municipality:municipalities(id, name, slug, region, latitude, longitude))"
    )
    .eq("list_id", list.id)
    .order("position", { ascending: true })
    .order("created_at", { ascending: false });

  const restaurants = await attachTagsToRestaurants(
    supabase,
    (listItems ?? [])
      .map((item) => item.restaurant)
      .filter(Boolean) as unknown as Restaurant[]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/my-places?tab=collections"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-500 dark:text-slate-400"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Collections
      </Link>

      <div className="mt-4 flex flex-col gap-3 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="flex items-center gap-2 text-3xl font-bold">
              <FolderHeart className="h-7 w-7 text-brand-500" />
              {list.title}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium dark:bg-slate-800">
              {list.is_public ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {list.is_public ? "Public" : "Private"}
            </span>
          </div>
          {list.description && (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {list.description}
            </p>
          )}
        </div>
        <span className="text-sm text-slate-500 dark:text-slate-400">
          {restaurants.length} {restaurants.length === 1 ? "restaurant" : "restaurants"}
        </span>
      </div>

      {restaurants.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No restaurants in this collection yet.
          </p>
          <Link
            href="/explore"
            className="mt-3 inline-block text-sm font-semibold text-brand-500 hover:underline"
          >
            Explore restaurants to add →
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((restaurant) => (
            <div key={restaurant.id} className="space-y-2">
              <RestaurantCard restaurant={restaurant} />
              {isOwner && (
                <form
                  action={removeFromCollection.bind(
                    null,
                    list.id,
                    restaurant.id,
                    list.slug
                  )}
                >
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-500 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove from collection
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
