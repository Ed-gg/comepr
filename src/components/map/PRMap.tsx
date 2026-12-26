"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import type { Restaurant } from "@/types/database";
import { formatPriceRange } from "@/lib/restaurants";

interface PRMapProps {
  restaurants: Restaurant[];
  visitedSet: Set<string>;
  wantSet: Set<string>;
}

export default function PRMap({ restaurants, visitedSet, wantSet }: PRMapProps) {
  const mappable = restaurants.filter(
    (r) => typeof r.latitude === "number" && typeof r.longitude === "number"
  );

  return (
    <div className="h-[580px] w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
      <MapContainer
        center={[18.2208, -66.5901]}
        zoom={9}
        scrollWheelZoom={true}
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {mappable.map((r) => {
          const isVisited = visitedSet.has(r.id);
          const isWant = wantSet.has(r.id);
          const color = isVisited ? "#22c55e" : isWant ? "#eab308" : "#f97316";

          return (
            <CircleMarker
              key={r.id}
              center={[r.latitude!, r.longitude!]}
              radius={9}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: color,
                fillOpacity: 0.92,
              }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1 text-slate-900">
                  <p className="font-bold text-sm leading-snug">{r.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.municipality?.name || "Puerto Rico"} • {r.primary_cuisine || "Restaurant"} •{" "}
                    {formatPriceRange(r.price_range)}
                  </p>
                  {isVisited && (
                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      ✓ Visited
                    </span>
                  )}
                  <div className="pt-1.5">
                    <Link
                      href={`/restaurants/${r.slug}`}
                      className="inline-block rounded-md bg-orange-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-orange-600"
                    >
                      View Restaurant →
                    </Link>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}