"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  Bookmark,
  Heart,
  FolderHeart,
  Calendar,
  Globe,
  Lock,
  Trash2,
} from "lucide-react";
import { JournalClient, type JournalEntryItem } from "@/components/journal/JournalClient";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import { StarRating } from "@/components/restaurants/StarRating";
import { createCollection, deleteCollection } from "@/app/actions/interactions";
import type { Restaurant } from "@/types/database";

export type MyPlacesTab =
  | "journal"
  | "visited"
  | "want"
  | "favorites"
  | "collections";

export interface CollectionItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  is_public: boolean;
  items?: { count: number }[] | null;
}

interface VisitItem {
  id: string;
  visited_at: string;
  rating: number | null;
  estimated_spend: number | null;
  companions: string | null;
  restaurant: {
    name: string;
    slug: string;
    municipality?: { name: string } | null;
  } | null;
}

interface WantItem {
  id: string;
  priority: string;
  notes: string | null;
  restaurant: {
    name: string;
    slug: string;
    primary_cuisine: string | null;
    municipality?: { name: string } | null;
  } | null;
}

export function MyPlacesClient({
  journalEntries,
  visits,
  wantList,
  favorites,
  collections,
  initialTab = "journal",
}: {
  journalEntries: JournalEntryItem[];
  visits: VisitItem[];
  wantList: WantItem[];
  favorites: Restaurant[];
  collections: CollectionItem[];
  initialTab?: MyPlacesTab;
}) {
  const [tab, setTab] = useState<MyPlacesTab>(initialTab);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["journal", "Food Journal", BookOpen, journalEntries.length],
              ["visited", "Visited", Check, visits.length],
              ["want", "Want to Visit", Bookmark, wantList.length],
              ["favorites", "Favorites", Heart, favorites.length],
              ["collections", "Collections", FolderHeart, collections.length],
            ] as const
          ).map(([key, label, Icon, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                tab === key
                  ? "bg-brand-500 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
              <span className="ml-1 rounded-full bg-black/15 px-1.5 py-0.5 text-[11px]">
                {count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-4">
        {tab === "journal" && <JournalClient entries={journalEntries} />}

        {tab === "visited" && (
          <div className="space-y-3 py-4">
            {visits.length === 0 ? (
              <p className="text-sm text-slate-500">No visits logged yet.</p>
            ) : (
              visits.map((v) => (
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
                      {v.restaurant?.municipality?.name && (
                        <span>• {v.restaurant.municipality.name}</span>
                      )}
                      {v.estimated_spend !== null && (
                        <span>• ${Number(v.estimated_spend).toFixed(2)}</span>
                      )}
                    </p>
                  </div>
                  <StarRating rating={v.rating} />
                </div>
              ))
            )}
          </div>
        )}

        {tab === "want" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 py-4">
            {wantList.length === 0 ? (
              <p className="text-sm text-slate-500">Your Want-to-Visit list is empty.</p>
            ) : (
              wantList.map((item) => (
                <Link
                  key={item.id}
                  href={`/restaurants/${item.restaurant?.slug}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 hover:border-brand-400 dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="font-bold">{item.restaurant?.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.restaurant?.municipality?.name} • {item.restaurant?.primary_cuisine}
                  </p>
                  {item.notes && <p className="mt-2 text-xs text-slate-400">{item.notes}</p>}
                </Link>
              ))
            )}
          </div>
        )}

        {tab === "favorites" && (
          <div className="py-4">
            {favorites.length === 0 ? (
              <p className="text-sm text-slate-500">No favorites saved yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {favorites.map((r) => (
                  <RestaurantCard key={r.id} restaurant={r} isFavorite />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "collections" && (
          <div className="space-y-6 py-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create custom lists like &ldquo;Best Burgers in PR&rdquo;, &ldquo;Romantic Spots&rdquo;, or &ldquo;West Coast Road Trip&rdquo;.
            </p>

            <form
              action={createCollection}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
            >
              <input
                name="title"
                required
                placeholder="Collection title (e.g., Best Coffee Shops)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                name="description"
                placeholder="Short description (optional)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" name="is_public" />
                <span>Make this collection public (shareable link)</span>
              </label>
              <div className="sm:text-right">
                <button
                  type="submit"
                  className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                >
                  Create Collection
                </button>
              </div>
            </form>

            {collections.length === 0 ? (
              <p className="text-sm text-slate-500">No collections created yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {collections.map((list) => (
                  <div
                    key={list.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/collections/${list.slug}`}
                          className="text-lg font-bold hover:text-brand-500"
                        >
                          {list.title}
                        </Link>
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-slate-800">
                          {list.is_public ? (
                            <Globe className="h-3 w-3" />
                          ) : (
                            <Lock className="h-3 w-3" />
                          )}
                          {list.is_public ? "Public" : "Private"}
                        </span>
                      </div>
                      {list.description && (
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {list.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-slate-800">
                      <span>{list.items?.[0]?.count ?? 0} restaurants</span>
                      <form action={deleteCollection.bind(null, list.id)}>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 text-red-500 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
