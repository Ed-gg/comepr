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
}

export function RestaurantCard({
  restaurant,
  view = "grid",
  isVisited = false,
  isFavorite = false,
  isWantToVisit = false,
}: RestaurantCardProps) {
  const municipalityName = restaurant.municipality?.name ?? "Puerto Rico";
  const tags = restaurant.tags ?? [];
  const visibleTags = tags.slice(0, 3);
  const extraTagCount = tags.length - visibleTags.length;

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
              <MapPin className="h-3.5 w-3.5 text-brand-500 shrink-0" />
              <span>{municipalityName}</span>
            </p>
            {visibleTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {tag}
                  </span>
                ))}
                {extraTagCount > 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-400 dark:bg-slate-800">
                    +{extraTagCount}
                  </span>
                )}
              </div>
            )}
          </div>

          {restaurant.google_rating !== null && (
            <div className="flex items-center gap-1.5 pt-1">
              <StarRating rating={restaurant.google_rating} />
              {restaurant.google_review_count !== null && (
                <span className="text-xs text-slate-400">({restaurant.google_review_count})</span>
              )}
            </div>
          )}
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
        </p>

        {visibleTags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {tag}
              </span>
            ))}
            {extraTagCount > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-400 dark:bg-slate-800">
                +{extraTagCount}
              </span>
            )}
          </div>
        )}

        {restaurant.google_rating !== null && (
          <div className="mt-auto pt-3">
            <div className="flex items-center gap-1 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800/80">
              <StarRating rating={restaurant.google_rating} />
              {restaurant.google_review_count !== null && (
                <span className="text-slate-400">({restaurant.google_review_count})</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}