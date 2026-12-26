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

export function getWeightedRatingScore(
  rating: number | null | undefined,
  reviewCount: number | null | undefined,
  { priorMean, minReviews }: { priorMean: number; minReviews: number }
): number {
  if (!rating || rating <= 0) return 0;
  const count = Math.max(0, reviewCount ?? 0);
  if (count === 0) return (rating + minReviews * priorMean) / (1 + minReviews);
  return (count * rating + minReviews * priorMean) / (count + minReviews);
}

/**
 * Ranks Google ratings using a Bayesian weighted average (C = 3.8, m = 100)
 * so restaurants with many positive reviews beat low-volume 5-star listings
 * (e.g. 4.5★ with 200 reviews -> 4.27 vs 5.0★ with 20 reviews -> 4.00).
 */
export function compareByGoogleRating(a: Restaurant, b: Restaurant): number {
  const params = { priorMean: 3.8, minReviews: 100 };
  const scoreDiff =
    getWeightedRatingScore(b.google_rating, b.google_review_count, params) -
    getWeightedRatingScore(a.google_rating, a.google_review_count, params);
  if (scoreDiff !== 0) return scoreDiff;

  const countDiff = (b.google_review_count ?? 0) - (a.google_review_count ?? 0);
  if (countDiff !== 0) return countDiff;

  return (b.google_rating ?? 0) - (a.google_rating ?? 0);
}

/**
 * Ranks ComePR ratings using a Bayesian weighted average (C = 3.5, m = 25)
 * tuned for community review volume while rewarding high-volume positive places.
 */
export function compareByComeprRating(a: Restaurant, b: Restaurant): number {
  const params = { priorMean: 3.5, minReviews: 25 };
  const scoreDiff =
    getWeightedRatingScore(b.comepr_avg_rating, b.comepr_review_count, params) -
    getWeightedRatingScore(a.comepr_avg_rating, a.comepr_review_count, params);
  if (scoreDiff !== 0) return scoreDiff;

  const countDiff = (b.comepr_review_count ?? 0) - (a.comepr_review_count ?? 0);
  if (countDiff !== 0) return countDiff;

  return (b.comepr_avg_rating ?? 0) - (a.comepr_avg_rating ?? 0);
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