import Link from "next/link";
import { Check, Heart, MapPin, UtensilsCrossed, Bookmark } from "lucide-react";
import type { Restaurant } from "@/types/database";
import { formatPriceRange } from "@/lib/restaurants";
import { StarRating } from "@/components/restaurants/StarRating";

export interface RestaurantCardProps {
  restaurant: Restaurant;
  view?: "grid" | "list";
  isVisited?: boolean;
  isFavorite?: boolean;
  isWantToVisit?: boolean;
  compareSelected?: boolean;
  onToggleCompare?: (id: string) => void;
}

export function RestaurantCard({
  restaurant,
  view = "grid",
  isVisited = false,
  isFavorite = false,
  isWantToVisit = false,
  compareSelected = false,
  onToggleCompare,
}: RestaurantCardProps) {
  const municipalityName = restaurant.municipality?.name ?? "Puerto Rico";

  if (view === "list") {
    return (
      <div className="group flex flex-col sm:flex-row gap-4 rounded-2xl border border-slate-200 bg-white p-3.5 transition-all hover:border-brand-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700">
        <Link
          href={`/restaurants/${restaurant.slug}`}
          className="relative h-36 sm:h-28 sm:w-44 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800"
        >
          {restaurant.main_photo_url ? (
            <img
              src={restaurant.main_photo_url}
              alt={restaurant.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
              <UtensilsCrossed className="h-8 w-8" />
            </div>
          )}
          {isVisited && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-visited-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
              <Check className="h-3 w-3" /> Visited
            </span>
          )}
        </Link>

        <div className="flex flex-1 flex-col justify-between gap-2">
          <div>
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/restaurants/${restaurant.slug}`}
                className="text-lg font-bold text-slate-900 group-hover:text-brand-500 dark:text-white"
              >
                {restaurant.name}
              </Link>
              <div className="flex items-center gap-1.5">
                {isFavorite && <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />}
                {isWantToVisit && <Bookmark className="h-4 w-4 fill-brand-500 text-brand-500" />}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {formatPriceRange(restaurant.price_range)}
                </span>
              </div>
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-brand-500" />
              {municipalityName}
              {restaurant.primary_cuisine && (
                <>
                  <span>•</span>
                  <span>{restaurant.primary_cuisine}</span>
                </>
              )}
            </p>
            {restaurant.description && (
              <p className="mt-1.5 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                {restaurant.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">ComePR</span>
                <StarRating rating={restaurant.comepr_avg_rating} />
                <span className="text-xs text-slate-400">({restaurant.comepr_review_count})</span>
              </div>
              {restaurant.google_rating !== null && (
                <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 dark:border-slate-700">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Google</span>
                  <StarRating rating={restaurant.google_rating} />
                  {restaurant.google_review_count !== null && (
                    <span className="text-xs text-slate-400">({restaurant.google_review_count})</span>
                  )}
                </div>
              )}
            </div>

            {onToggleCompare && (
              <button
                type="button"
                onClick={() => onToggleCompare(restaurant.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                  compareSelected
                    ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-300"
                    : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {compareSelected ? "Selected to compare" : "+ Compare"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700">
      <Link
        href={`/restaurants/${restaurant.slug}`}
        className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
      >
        {restaurant.main_photo_url ? (
          <img
            src={restaurant.main_photo_url}
            alt={restaurant.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
            <UtensilsCrossed className="h-9 w-9" />
            <span className="text-[11px] font-medium">No photo yet</span>
          </div>
        )}

        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
          {isVisited && (
            <span className="inline-flex items-center gap-1 rounded-full bg-visited-500 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
              <Check className="h-3 w-3" /> Visited
            </span>
          )}
          {restaurant.is_local_business && (
            <span className="rounded-full bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              Local PR
            </span>
          )}
        </div>

        <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
          {isFavorite && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow dark:bg-slate-900/90">
              <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
            </span>
          )}
          {isWantToVisit && (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow dark:bg-slate-900/90">
              <Bookmark className="h-4 w-4 fill-brand-500 text-brand-500" />
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/restaurants/${restaurant.slug}`}
            className="line-clamp-1 text-base font-bold text-slate-900 group-hover:text-brand-500 dark:text-white"
          >
            {restaurant.name}
          </Link>
          <span className="shrink-0 text-xs font-bold text-slate-500 dark:text-slate-400">
            {formatPriceRange(restaurant.price_range)}
          </span>
        </div>

        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <MapPin className="h-3.5 w-3.5 text-brand-500 shrink-0" />
          <span className="truncate">{municipalityName}</span>
          {restaurant.primary_cuisine && (
            <>
              <span>•</span>
              <span className="truncate">{restaurant.primary_cuisine}</span>
            </>
          )}
        </p>

        <div className="mt-auto pt-3 space-y-1.5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">ComePR</span>
            <div className="flex items-center gap-1">
              <StarRating rating={restaurant.comepr_avg_rating} />
              <span className="text-slate-400">({restaurant.comepr_review_count})</span>
            </div>
          </div>

          {restaurant.google_rating !== null && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-medium">Google</span>
              <div className="flex items-center gap-1">
                <StarRating rating={restaurant.google_rating} />
                {restaurant.google_review_count !== null && (
                  <span className="text-slate-400">({restaurant.google_review_count})</span>
                )}
              </div>
            </div>
          )}

          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(restaurant.id)}
              className={`mt-2 w-full rounded-lg py-1.5 text-xs font-medium border transition-colors ${
                compareSelected
                  ? "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-300"
                  : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {compareSelected ? "✓ Added to compare" : "+ Compare"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}