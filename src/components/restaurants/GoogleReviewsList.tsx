"use client";

import { useState } from "react";
import { Avatar } from "@/components/profile/Avatar";
import { StarRating } from "@/components/restaurants/StarRating";
import type { GoogleMapReview } from "@/lib/google-reviews";

const PREVIEW_CHAR_LIMIT = 180;

function ReviewItem({ review }: { review: GoogleMapReview }) {
  const [expanded, setExpanded] = useState(false);
  const text = review.text?.trim() ?? "";
  const isLong = text.length > PREVIEW_CHAR_LIMIT;
  const visibleText =
    !isLong || expanded
      ? text
      : `${text.slice(0, PREVIEW_CHAR_LIMIT).trimEnd()}…`;

  return (
    <div className="flex items-start gap-2.5 border-b border-slate-100 pb-4 last:border-0 last:pb-0 dark:border-slate-800">
      <Avatar
        src={review.authorPhotoUrl}
        name={review.authorName}
        size="sm"
        className="mt-0.5 ring-1 ring-slate-200 dark:ring-slate-700"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {review.authorUri ? (
              <a
                href={review.authorUri}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-sm font-semibold hover:text-brand-500 hover:underline"
              >
                {review.authorName}
              </a>
            ) : (
              <span className="block truncate text-sm font-semibold">
                {review.authorName}
              </span>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <StarRating rating={review.rating} />
              {review.relativeTime && (
                <span className="text-[11px] text-slate-400">
                  {review.relativeTime}
                </span>
              )}
            </div>
          </div>
        </div>

        {text && (
          <div className="mt-1.5">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {visibleText}
            </p>
            {isLong && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="mt-1 text-xs font-semibold text-brand-500 hover:underline"
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function GoogleReviewsList({ reviews }: { reviews: GoogleMapReview[] }) {
  return (
    <div className="mt-4 space-y-4">
      {reviews.map((rev) => (
        <ReviewItem key={rev.id} review={rev} />
      ))}
    </div>
  );
}
