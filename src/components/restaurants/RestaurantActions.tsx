"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Heart, Bookmark, Star, FolderPlus, X, Trash2 } from "lucide-react";
import {
  toggleFavorite,
  toggleWantToVisit,
  logVisit,
  upsertReview,
  deleteReview,
  addToCollection,
} from "@/app/actions/interactions";

interface RestaurantActionsProps {
  restaurantId: string;
  slug: string;
  isLoggedIn: boolean;
  isVisited: boolean;
  visitCount: number;
  isFavorite: boolean;
  isWantToVisit: boolean;
  userReview: {
    id: string;
    rating: number;
    title: string | null;
    body: string | null;
    private_notes: string | null;
  } | null;
  userLists: { id: string; title: string }[];
}

export function RestaurantActions({
  restaurantId,
  slug,
  isLoggedIn,
  isVisited,
  visitCount,
  isFavorite,
  isWantToVisit,
  userReview,
  userLists,
}: RestaurantActionsProps) {
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [rating, setRating] = useState<number>(userReview?.rating ?? 4.5);

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="font-semibold">Track your visit &amp; rate this spot</p>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Log in to mark restaurants visited, save to Want to Visit, and write reviews.
        </p>
        <Link
          href="/login"
          className="mt-3 inline-flex w-full justify-center rounded-lg bg-brand-500 px-4 py-2 font-semibold text-white hover:bg-brand-600"
        >
          Log in to ComePR
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap gap-2">
        {/* Mark Visited / Log Visit */}
        <button
          type="button"
          onClick={() => setShowVisitModal(true)}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors ${
            isVisited
              ? "bg-visited-500 text-white hover:bg-visited-600"
              : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
          }`}
        >
          <Check className="h-4 w-4" />
          {isVisited ? `Visited (${visitCount})` : "Mark Visited"}
        </button>

        {/* Favorite */}
        <form action={toggleFavorite.bind(null, restaurantId, slug)}>
          <button
            type="submit"
            title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
            className={`inline-flex items-center justify-center rounded-lg border px-3 py-2.5 transition-colors ${
              isFavorite
                ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/50"
                : "border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? "fill-rose-500 text-rose-500" : ""}`} />
          </button>
        </form>

        {/* Want to Visit */}
        <form action={toggleWantToVisit}>
          <input type="hidden" name="restaurant_id" value={restaurantId} />
          <input type="hidden" name="slug" value={slug} />
          <button
            type="submit"
            title={isWantToVisit ? "Remove from Want to Visit" : "Save to Want to Visit"}
            className={`inline-flex items-center justify-center rounded-lg border px-3 py-2.5 transition-colors ${
              isWantToVisit
                ? "border-brand-300 bg-brand-50 text-brand-600 dark:border-brand-800 dark:bg-brand-950/50"
                : "border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isWantToVisit ? "fill-brand-500 text-brand-500" : ""}`} />
          </button>
        </form>
      </div>

      {/* Write / Edit Review Toggle */}
      <button
        type="button"
        onClick={() => setShowReviewForm(!showReviewForm)}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
      >
        <Star className="h-4 w-4 text-amber-400" />
        {userReview ? `Edit Your Review (${userReview.rating}★)` : "Rate & Write a Review"}
      </button>

      {/* Add to Collection */}
      {userLists.length > 0 && (
        <form action={addToCollection} className="flex gap-2">
          <input type="hidden" name="restaurant_id" value={restaurantId} />
          <input type="hidden" name="slug" value={slug} />
          <select
            name="list_id"
            defaultValue=""
            required
            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="" disabled>
              Add to collection...
            </option>
            {userLists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <FolderPlus className="h-3.5 w-3.5" /> Add
          </button>
        </form>
      )}

      {/* Inline Review Form */}
      {showReviewForm && (
        <form
          action={async (fd) => {
            await upsertReview(fd);
            setShowReviewForm(false);
          }}
          className="mt-3 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
        >
          <input type="hidden" name="restaurant_id" value={restaurantId} />
          <input type="hidden" name="slug" value={slug} />
          <div>
            <label className="block text-xs font-semibold mb-1">
              Your Rating: <span className="text-amber-500">{rating.toFixed(1)} ★</span>
            </label>
            <input
              type="range"
              name="rating"
              min="0.5"
              max="5"
              step="0.5"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full accent-brand-500"
            />
          </div>
          <input
            name="title"
            defaultValue={userReview?.title || ""}
            placeholder="Headline (optional)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            name="body"
            rows={3}
            defaultValue={userReview?.body || ""}
            placeholder="Share your honest thoughts on the food, vibe, and service..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <textarea
            name="private_notes"
            rows={2}
            defaultValue={userReview?.private_notes || ""}
            placeholder="Private note (only visible to you)"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="submit"
              className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600"
            >
              Save Review
            </button>
            {userReview && (
              <button
                type="button"
                onClick={async () => {
                  await deleteReview(userReview.id, slug);
                  setShowReviewForm(false);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-500 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            )}
          </div>
        </form>
      )}

      {/* Log Visit Modal */}
      {showVisitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Log a Visit</h3>
              <button
                type="button"
                onClick={() => setShowVisitModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              action={async (fd) => {
                await logVisit(fd);
                setShowVisitModal(false);
              }}
              className="space-y-3"
            >
              <input type="hidden" name="restaurant_id" value={restaurantId} />
              <input type="hidden" name="slug" value={slug} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Date Visited</label>
                  <input
                    type="date"
                    name="visited_at"
                    required
                    defaultValue={new Date().toISOString().slice(0, 10)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Amount Spent ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    name="estimated_spend"
                    placeholder="25.00"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Visit Rating (0.5–5.0, optional)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="5"
                  name="rating"
                  placeholder="4.5"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Visited With (optional)</label>
                <input
                  type="text"
                  name="companions"
                  placeholder="Family, friends, solo..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Journal Notes</label>
                <textarea
                  name="experience"
                  rows={2}
                  placeholder="What did you order or love?"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              {isWantToVisit && (
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" name="remove_from_want" defaultChecked />
                  <span>Move out of Want-to-Visit list</span>
                </label>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-visited-500 py-2.5 text-sm font-semibold text-white hover:bg-visited-600"
              >
                Save Visit
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}