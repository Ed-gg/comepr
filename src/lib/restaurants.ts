import type { Restaurant } from "@/types/database";

export function formatPriceRange(price: number | null | undefined): string {
  if (!price) return "—";
  return "$".repeat(Math.min(Math.max(price, 1), 4));
}

export function getStatusBadge(status: Restaurant["status"]) {
  switch (status) {
    case "open":
      return { label: "Open", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" };
    case "temporarily_closed":
      return { label: "Temp. Closed", className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" };
    case "permanently_closed":
      return { label: "Closed", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" };
    default:
      return { label: "Unverified", className: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" };
  }
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}