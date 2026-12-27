"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  List,
  Lock,
  Globe,
  Trash2,
  Search,
  MapPin,
  DollarSign,
  Users,
  Star,
} from "lucide-react";
import { StarRating } from "@/components/restaurants/StarRating";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { toggleJournalPrivacy, deleteJournalEntry } from "@/app/actions/journal";

export interface JournalEntryItem {
  id: string;
  visit_date: string;
  rating: number | null;
  experience: string | null;
  price_paid: number | null;
  companions: string | null;
  private_notes: string | null;
  is_public: boolean;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    primary_cuisine: string | null;
    municipality?: { name: string } | null;
  } | null;
}

export function JournalClient({ entries }: { entries: JournalEntryItem[] }) {
  const [view, setView] = useState<"timeline" | "calendar">("timeline");
  const [query, setQuery] = useState("");
  const [minRating, setMinRating] = useState<string>("all");

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        e.restaurant?.name.toLowerCase().includes(q) ||
        e.restaurant?.municipality?.name.toLowerCase().includes(q) ||
        e.experience?.toLowerCase().includes(q) ||
        e.companions?.toLowerCase().includes(q);

      const matchesRating =
        minRating === "all" || (e.rating !== null && e.rating >= Number(minRating));

      return matchesQuery && matchesRating;
    });
  }, [entries, query, minRating]);

  // Group entries by YYYY-MM for Calendar/Monthly view
  const groupedByMonth = useMemo(() => {
    const map = new Map<string, JournalEntryItem[]>();
    for (const item of filtered) {
      const monthKey = item.visit_date.slice(0, 7); // YYYY-MM
      if (!map.has(monthKey)) map.set(monthKey, []);
      map.get(monthKey)!.push(item);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const totalSpend = filtered.reduce((sum, e) => sum + (Number(e.price_paid) || 0), 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Personal Food Journal</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"} • Total logged spend:{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              ${totalSpend.toFixed(2)}
            </span>
          </p>
        </div>

        {/* View Toggle */}
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setView("timeline")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              view === "timeline"
                ? "bg-brand-500 text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <List className="h-3.5 w-3.5" /> Timeline
          </button>
          <button
            type="button"
            onClick={() => setView("calendar")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              view === "calendar"
                ? "bg-brand-500 text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" /> Monthly
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurant, town, notes, or companions..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <FilterDropdown
          value={minRating === "all" ? "" : minRating}
          onChange={(val) => setMinRating(val || "all")}
          options={[
            { value: "4.5", label: "4.5★ & up" },
            { value: "4", label: "4.0★ & up" },
            { value: "3", label: "3.0★ & up" },
          ]}
          placeholder="All Ratings"
          allLabel="All Ratings"
          searchable={false}
          align="right"
          icon={<Star className="h-4 w-4" />}
          className="sm:w-48"
        />
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">No journal entries found.</p>
          <p className="mt-1 text-sm text-slate-500">
            Log a visit on any restaurant page to automatically create a private journal entry.
          </p>
          <Link
            href="/explore"
            className="mt-4 inline-block rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white"
          >
            Explore Restaurants
          </Link>
        </div>
      ) : view === "timeline" ? (
        <div className="mt-6 space-y-4">
          {filtered.map((entry) => (
            <JournalCard key={entry.id} entry={entry} />
          ))}
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {groupedByMonth.map(([monthKey, monthEntries]) => {
            const [year, month] = monthKey.split("-");
            const monthLabel = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString(
              "en-US",
              { month: "long", year: "numeric" }
            );
            const monthSpend = monthEntries.reduce(
              (s, e) => s + (Number(e.price_paid) || 0),
              0
            );
            return (
              <section key={monthKey}>
                <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                  <h2 className="text-lg font-bold">{monthLabel}</h2>
                  <span className="text-xs font-medium text-slate-500">
                    {monthEntries.length} visits • ${monthSpend.toFixed(2)}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {monthEntries.map((entry) => (
                    <JournalCard key={entry.id} entry={entry} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function JournalCard({ entry }: { entry: JournalEntryItem }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            href={`/restaurants/${entry.restaurant?.slug || ""}`}
            className="text-lg font-bold hover:text-brand-500"
          >
            {entry.restaurant?.name || "Unknown Restaurant"}
          </Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> {entry.visit_date}
            </span>
            {entry.restaurant?.municipality?.name && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-brand-500" />
                {entry.restaurant.municipality.name}
              </span>
            )}
          </p>
        </div>
        <StarRating rating={entry.rating} />
      </div>

      {entry.experience && (
        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {entry.experience}
        </p>
      )}

      {entry.private_notes && (
        <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
          <span className="font-semibold">Private note:</span> {entry.private_notes}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3">
          {entry.price_paid !== null && (
            <span className="inline-flex items-center gap-1 font-medium">
              <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
              {Number(entry.price_paid).toFixed(2)}
            </span>
          )}
          {entry.companions && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {entry.companions}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <form action={toggleJournalPrivacy.bind(null, entry.id, entry.is_public)}>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              {entry.is_public ? (
                <>
                  <Globe className="h-3 w-3 text-brand-500" /> Public
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Private
                </>
              )}
            </button>
          </form>

          <form action={deleteJournalEntry.bind(null, entry.id)}>
            <button
              type="submit"
              title="Delete entry"
              className="text-slate-400 hover:text-red-500"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}