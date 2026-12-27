"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Star, Trash2, PenLine, Loader2, MessageSquare } from "lucide-react";
import { Avatar } from "@/components/profile/Avatar";
import { AdminBadge } from "@/components/profile/AdminBadge";
import { StarRating } from "@/components/restaurants/StarRating";
import { upsertReview, deleteReview } from "@/app/actions/interactions";
import { moderateDeleteReview } from "@/app/actions/admin";

export interface CommunityReviewItem {
  id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string | null;
  created_at: string;
  author: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
    role: string;
  };
}

interface CommunityReviewsProps {
  restaurantId: string;
  slug: string;
  avgRating: number | null;
  reviewCount: number;
  reviews: CommunityReviewItem[];
  currentUserId: string | null;
  isAdmin: boolean;
}

const STAR_VALUES = [1, 2, 3, 4, 5];

export function CommunityReviews({
  restaurantId,
  slug,
  avgRating,
  reviewCount,
  reviews,
  currentUserId,
  isAdmin,
}: CommunityReviewsProps) {
  const router = useRouter();
  const existingMine = currentUserId
    ? reviews.find((r) => r.user_id === currentUserId) ?? null
    : null;

  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState<string>(existingMine ? String(existingMine.rating) : "5");
  const [title, setTitle] = useState(existingMine?.title ?? "");
  const [body, setBody] = useState(existingMine?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function openEditor() {
    setError(null);
    if (existingMine) {
      setRating(String(existingMine.rating));
      setTitle(existingMine.title ?? "");
      setBody(existingMine.body ?? "");
    }
    setShowForm((prev) => !prev);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(rating);
    if (!Number.isFinite(numeric) || numeric < 0.5 || numeric > 5) {
      setError("Please pick a rating between 0.5 and 5.0.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("restaurant_id", restaurantId);
      fd.set("slug", slug);
      fd.set("rating", String(Math.round(numeric * 2) / 2));
      fd.set("title", title);
      fd.set("body", body);
      await upsertReview(fd);
      setShowForm(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your review.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(review: CommunityReviewItem) {
    if (!confirm("Delete this review?")) return;
    setDeletingId(review.id);
    setError(null);
    try {
      if (isAdmin && review.user_id !== currentUserId) {
        const res = await moderateDeleteReview(review.id, slug, review.author.username);
        if (res?.error) {
          setError(res.error);
          return;
        }
      } else {
        await deleteReview(review.id, slug);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete review.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-brand-500" />
            ComePR Community Reviews ({reviewCount})
          </h2>
          {avgRating !== null && reviewCount > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <StarRating rating={avgRating} size="sm" />
              <span className="text-xs text-slate-500">
                Average from {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
              </span>
            </div>
          )}
        </div>

        {currentUserId ? (
          <button
            type="button"
            onClick={openEditor}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-600 transition-colors"
          >
            <PenLine className="h-3.5 w-3.5" />
            {existingMine ? "Edit Your Review" : "Write a Review"}
          </button>
        ) : (
          <Link
            href="/login"
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Log in to review
          </Link>
        )}
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      {/* Write / Edit Review Form */}
      {showForm && currentUserId && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950"
        >
          <div>
            <label className="block text-xs font-medium mb-1.5">Your Rating</label>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                {STAR_VALUES.map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(String(star))}
                    aria-label={`Rate ${star} stars`}
                    className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        Number(rating) >= star
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300 dark:text-slate-600"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="5"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Headline (optional)</label>
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Best mofongo on the west coast"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Your Review (optional)</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share what you ordered, the vibe, service, or tips for others..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{existingMine ? "Update Review" : "Post Review"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Reviews List */}
      {reviews.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No ComePR reviews yet. Be the first to share your thoughts!
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {reviews.map((review) => {
            const displayName = review.author.full_name || `@${review.author.username}`;
            const canDelete = currentUserId === review.user_id || isAdmin;

            return (
              <article key={review.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      src={review.author.avatar_url}
                      name={displayName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 text-sm font-semibold text-slate-900 dark:text-white">
                        <span className="truncate">{displayName}</span>
                        {review.author.role === "admin" && <AdminBadge />}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <StarRating rating={review.rating} size="sm" />
                        <span>{new Date(review.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      disabled={deletingId === review.id}
                      onClick={() => handleDelete(review)}
                      title={
                        isAdmin && review.user_id !== currentUserId
                          ? "Remove review (Admin)"
                          : "Delete your review"
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {review.title && (
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {review.title}
                  </p>
                )}
                {review.body && (
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {review.body}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
