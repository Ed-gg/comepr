import { Star } from "lucide-react";

export function StarRating({
  rating,
  size = "sm",
}: {
  rating: number | null | undefined;
  size?: "sm" | "md" | "lg";
}) {
  if (rating === null || rating === undefined) {
    return <span className="text-xs text-slate-400">No ratings yet</span>;
  }

  const iconSize = size === "lg" ? "h-5 w-5" : size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  const rounded = Math.round(rating * 2) / 2;

  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = rounded >= star;
        const half = !filled && rounded >= star - 0.5;
        return (
          <span key={star} className="relative inline-flex">
            <Star className={`${iconSize} text-slate-300 dark:text-slate-700`} />
            {(filled || half) && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: half ? "50%" : "100%" }}
              >
                <Star className={`${iconSize} fill-amber-400 text-amber-400`} />
              </span>
            )}
          </span>
        );
      })}
      <span className="ml-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
        {Number(rating).toFixed(1)}
      </span>
    </div>
  );
}