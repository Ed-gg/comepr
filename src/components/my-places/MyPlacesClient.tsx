"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Check, Bookmark, Heart, FolderHeart, Calendar } from "lucide-react";
import { JournalClient, type JournalEntryItem } from "@/components/journal/JournalClient";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import { StarRating } from "@/components/restaurants/StarRating";
import type { Restaurant } from "@/types/database";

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
}: {
  journalEntries: JournalEntryItem[];
  visits: VisitItem[];
  wantList: WantItem[];
  favorites: Restaurant[];
}) {
  const [tab, setTab] = useState<"journal" | "visited" | "want" | "favorites">("journal");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["journal", "Food Journal", BookOpen, journalEntries.length],
              ["visited", "Visited", Check, visits.length],
              ["want", "Want to Visit", Bookmark, wantList.length],
              ["favorites", "Favorites", Heart, favorites.length],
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

        <Link
          href="/collections"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-500 hover:underline"
        >
          <FolderHeart className="h-4 w-4" /> My Collections →
        </Link>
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
      </div>
    </div>
  );
}