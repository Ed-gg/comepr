"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { Restaurant, Municipality } from "@/types/database";

const PRMap = dynamic(() => import("@/components/map/PRMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[580px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
      Loading Puerto Rico map...
    </div>
  ),
});

interface MapClientProps {
  restaurants: Restaurant[];
  municipalities: Municipality[];
  visitedIds: string[];
  wantIds: string[];
}

export function MapClient({
  restaurants,
  municipalities,
  visitedIds,
  wantIds,
}: MapClientProps) {
  const [filter, setFilter] = useState<"all" | "visited" | "unvisited" | "want">("all");
  const [municipalityId, setMunicipalityId] = useState("");

  const visitedSet = useMemo(() => new Set(visitedIds), [visitedIds]);
  const wantSet = useMemo(() => new Set(wantIds), [wantIds]);

  const filtered = useMemo(() => {
    return restaurants.filter((r) => {
      if (municipalityId && String(r.municipality_id) !== municipalityId) return false;
      if (filter === "visited") return visitedSet.has(r.id);
      if (filter === "unvisited") return !visitedSet.has(r.id);
      if (filter === "want") return wantSet.has(r.id);
      return true;
    });
  }, [restaurants, municipalityId, filter, visitedSet, wantSet]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Interactive Puerto Rico Map</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Showing {filtered.length} mapped spots across the island.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-500" /> Visited
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-yellow-500" /> Want to Visit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-orange-500" /> Unvisited
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(["all", "visited", "unvisited", "want"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                filter === tab
                  ? "bg-brand-500 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {tab === "want" ? "Want to Visit" : tab}
            </button>
          ))}
        </div>

        <select
          value={municipalityId}
          onChange={(e) => setMunicipalityId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All Municipalities (78)</option>
          {municipalities.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      <PRMap restaurants={filtered} visitedSet={visitedSet} wantSet={wantSet} />
    </div>
  );
}