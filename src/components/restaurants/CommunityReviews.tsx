"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  Trash2,
  PenLine,
  Loader2,
  MessageSquare,
  MessageCircle,
  Send,
  ChevronDown,
  ChevronUp,
  UserX,
} from "lucide-react";
import { Avatar } from "@/components/profile/Avatar";
import { AdminBadge } from "@/components/profile/AdminBadge";
import { StarRating } from "@/components/restaurants/StarRating";
import {
  upsertReview,
  deleteReview,
  createReviewReply,
  deleteReviewReply,
} from "@/app/actions/interactions";
import {
  banUserAdmin,
  moderateDeleteReview,
  moderateDeleteReviewReply,
} from "@/app/actions/admin";

export interface ReviewReplyItem {
  id: string;
  review_id: string;
  parent_reply_id: string | null;
  user_id: string;
  body: string;
  created_at: string;
  author: {
    username: string;
    full_name: string | null;
    avatar_url: string | null;
    role: string;
  };
}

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
  replies?: ReviewReplyItem[];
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
const COLLAPSED_REPLY_LIMIT = 2;

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d`;
  return date.toLocaleDateString();
}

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

  // Thread replies state (keyed by reviewId for instant optimistic UX)
  const [repliesByReview, setRepliesByReview] = useState<Record<string, ReviewReplyItem[]>>(() => {
    const initial: Record<string, ReviewReplyItem[]> = {};
    for (const r of reviews) {
      initial[r.id] = r.replies ?? [];
    }
    return initial;
  });
  const [replyComposer, setReplyComposer] = useState<{
    reviewId: string;
    parentReplyId: string | null;
    replyingToUsername: string;
  } | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [postingReply, setPostingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});

  function openEditor() {
    setError(null);
    if (existingMine) {
      setRating(String(existingMine.rating));
      setTitle(existingMine.title ?? "");
      setBody(existingMine.body ?? "");
    }
    setShowForm((prev) => !prev);
  }

  function openReplyComposer(
    reviewId: string,
    replyingToUsername: string,
    parentReplyId: string | null = null
  ) {
    setReplyError(null);
    if (
      replyComposer &&
      replyComposer.reviewId === reviewId &&
      replyComposer.parentReplyId === parentReplyId
    ) {
      setReplyComposer(null);
      setReplyBody("");
      return;
    }
    setReplyBody("");
    setReplyComposer({ reviewId, parentReplyId, replyingToUsername });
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
    if (!confirm("Delete this review and its replies?")) return;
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

  async function handlePostReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyComposer) return;
    const trimmed = replyBody.trim();
    if (!trimmed) {
      setReplyError("Please write a reply before posting.");
      return;
    }

    setPostingReply(true);
    setReplyError(null);
    try {
      const fd = new FormData();
      fd.set("review_id", replyComposer.reviewId);
      if (replyComposer.parentReplyId) {
        fd.set("parent_reply_id", replyComposer.parentReplyId);
      }
      fd.set("slug", slug);
      fd.set("body", trimmed);

      const res = await createReviewReply(fd);
      if (res.error || !res.reply) {
        setReplyError(res.error || "Could not post reply.");
        return;
      }

      const targetReviewId = replyComposer.reviewId;
      setRepliesByReview((prev) => ({
        ...prev,
        [targetReviewId]: [...(prev[targetReviewId] ?? []), res.reply!],
      }));
      setExpandedThreads((prev) => ({ ...prev, [targetReviewId]: true }));
      setReplyBody("");
      setReplyComposer(null);
      router.refresh();
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : "Could not post reply.");
    } finally {
      setPostingReply(false);
    }
  }

  async function handleDeleteReply(reply: ReviewReplyItem) {
    if (!confirm("Delete this reply?")) return;
    setDeletingId(reply.id);
    setReplyError(null);
    try {
      const res =
        isAdmin && reply.user_id !== currentUserId
          ? await moderateDeleteReviewReply(reply.id, slug, reply.author.username)
          : await deleteReviewReply(reply.id, slug);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setRepliesByReview((prev) => ({
        ...prev,
        [reply.review_id]: (prev[reply.review_id] ?? []).filter((r) => r.id !== reply.id),
      }));
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAdminBan(userId: string, username: string) {
    if (!confirm(`Ban @${username}? They will not be able to sign in.`)) return;
    setDeletingId(`ban:${userId}`);
    setError(null);
    const res = await banUserAdmin(userId, username, true, "Banned from review moderation");
    setDeletingId(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.refresh();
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

      {/* Reviews List (with X/Twitter-style connected threads) */}
      {reviews.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No ComePR reviews yet. Be the first to share your thoughts!
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {reviews.map((review) => {
            const displayName = review.author.full_name || `@${review.author.username}`;
            const canDelete = currentUserId === review.user_id || isAdmin;
            const threadReplies = repliesByReview[review.id] ?? [];
            const isComposerOnThisReview = replyComposer?.reviewId === review.id;
            const isExpanded = Boolean(expandedThreads[review.id]);
            const visibleReplies =
              isExpanded || threadReplies.length <= COLLAPSED_REPLY_LIMIT
                ? threadReplies
                : threadReplies.slice(0, COLLAPSED_REPLY_LIMIT);
            const hiddenCount = threadReplies.length - visibleReplies.length;
            const replyById = new Map(threadReplies.map((r) => [r.id, r]));
            const hasThreadLine = threadReplies.length > 0 || isComposerOnThisReview;

            return (
              <article key={review.id} className="py-4 first:pt-0 last:pb-0">
                {/* Parent Review Row */}
                <div className="flex gap-3">
                  {/* Avatar + X-style vertical thread line */}
                  <div className="flex flex-col items-center shrink-0">
                    <Link href={`/users/${encodeURIComponent(review.author.username)}`}>
                      <Avatar src={review.author.avatar_url} name={displayName} size="sm" />
                    </Link>
                    {hasThreadLine && (
                      <div className="mt-1.5 w-0.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700/80" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1 pb-2 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                          <Link
                            href={`/users/${encodeURIComponent(review.author.username)}`}
                            className="font-semibold text-slate-900 hover:text-brand-500 hover:underline dark:text-white truncate"
                          >
                            {displayName}
                          </Link>
                          {review.author.role === "admin" && <AdminBadge />}
                          <Link
                            href={`/users/${encodeURIComponent(review.author.username)}`}
                            className="text-xs text-slate-400 hover:text-brand-500"
                          >
                            @{review.author.username}
                          </Link>
                          <span className="text-xs text-slate-400">
                            · {formatShortDate(review.created_at)}
                          </span>
                        </div>
                        <div className="mt-0.5">
                          <StarRating rating={review.rating} size="sm" />
                        </div>
                      </div>

                      {(canDelete || (isAdmin && review.user_id !== currentUserId)) && (
                        <div className="flex items-center gap-1 shrink-0">
                          {isAdmin && review.user_id !== currentUserId && (
                            <button
                              type="button"
                              disabled={deletingId === `ban:${review.user_id}`}
                              onClick={() =>
                                handleAdminBan(review.user_id, review.author.username)
                              }
                              title={`Ban @${review.author.username} (Admin)`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-950/40"
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </button>
                          )}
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
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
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

                    {/* Review Action Row (Reply button like X/Twitter) */}
                    <div className="flex items-center gap-4 pt-1">
                      {currentUserId ? (
                        <button
                          type="button"
                          onClick={() =>
                            openReplyComposer(review.id, review.author.username, null)
                          }
                          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ml-2 text-xs font-medium text-slate-500 hover:bg-brand-500/10 hover:text-brand-500 transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>
                            {threadReplies.length > 0 ? threadReplies.length : "Reply"}
                          </span>
                        </button>
                      ) : (
                        <Link
                          href="/login"
                          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ml-2 text-xs font-medium text-slate-500 hover:text-brand-500 transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>
                            {threadReplies.length > 0 ? threadReplies.length : "Reply"}
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Replies Thread */}
                {visibleReplies.map((reply, idx) => {
                  const replyAuthorName =
                    reply.author.full_name || `@${reply.author.username}`;
                  const parentReply = reply.parent_reply_id
                    ? replyById.get(reply.parent_reply_id)
                    : null;
                  const canDeleteReply = currentUserId === reply.user_id || isAdmin;
                  const isLastVisible = idx === visibleReplies.length - 1;
                  const keepLineGoing =
                    !isLastVisible || hiddenCount > 0 || isComposerOnThisReview;

                  return (
                    <div key={reply.id} className="flex gap-3 pt-1">
                      {/* Reply avatar + continuous vertical thread line */}
                      <div className="flex flex-col items-center shrink-0 w-8">
                        <Link href={`/users/${encodeURIComponent(reply.author.username)}`}>
                          <Avatar
                            src={reply.author.avatar_url}
                            name={replyAuthorName}
                            size="xs"
                            className="mt-0.5"
                          />
                        </Link>
                        {keepLineGoing && (
                          <div className="mt-1.5 w-0.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700/80" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 pb-2 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                              <Link
                                href={`/users/${encodeURIComponent(reply.author.username)}`}
                                className="font-semibold text-slate-900 hover:text-brand-500 hover:underline dark:text-white truncate"
                              >
                                {replyAuthorName}
                              </Link>
                              {reply.author.role === "admin" && <AdminBadge />}
                              <Link
                                href={`/users/${encodeURIComponent(reply.author.username)}`}
                                className="text-xs text-slate-400 hover:text-brand-500"
                              >
                                @{reply.author.username}
                              </Link>
                              <span className="text-xs text-slate-400">
                                · {formatShortDate(reply.created_at)}
                              </span>
                            </div>
                            {parentReply && (
                              <p className="text-[11px] text-slate-400">
                                Replying to{" "}
                                <Link
                                  href={`/users/${encodeURIComponent(parentReply.author.username)}`}
                                  className="font-medium text-brand-500 hover:underline"
                                >
                                  @{parentReply.author.username}
                                </Link>
                              </p>
                            )}
                          </div>

                          {(canDeleteReply || (isAdmin && reply.user_id !== currentUserId)) && (
                            <div className="flex items-center gap-1 shrink-0">
                              {isAdmin && reply.user_id !== currentUserId && (
                                <button
                                  type="button"
                                  disabled={deletingId === `ban:${reply.user_id}`}
                                  onClick={() =>
                                    handleAdminBan(reply.user_id, reply.author.username)
                                  }
                                  title={`Ban @${reply.author.username} (Admin)`}
                                  className="rounded-lg p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-950/40"
                                >
                                  <UserX className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDeleteReply && (
                                <button
                                  type="button"
                                  disabled={deletingId === reply.id}
                                  onClick={() => handleDeleteReply(reply)}
                                  title={
                                    isAdmin && reply.user_id !== currentUserId
                                      ? "Remove reply (Admin)"
                                      : "Delete your reply"
                                  }
                                  className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                          {reply.body}
                        </p>

                        {currentUserId && (
                          <button
                            type="button"
                            onClick={() =>
                              openReplyComposer(review.id, reply.author.username, reply.id)
                            }
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 -ml-2 text-[11px] font-medium text-slate-400 hover:bg-brand-500/10 hover:text-brand-500 transition-colors"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>Reply</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Expand / Collapse long threads */}
                {threadReplies.length > COLLAPSED_REPLY_LIMIT && (
                  <div className="flex gap-3 pt-0.5">
                    <div className="flex w-8 flex-col items-center shrink-0">
                      {isComposerOnThisReview && (
                        <div className="w-0.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700/80" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedThreads((prev) => ({
                          ...prev,
                          [review.id]: !isExpanded,
                        }))
                      }
                      className="inline-flex items-center gap-1 pb-2 text-xs font-semibold text-brand-500 hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" /> Hide replies
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" /> Show {hiddenCount} more{" "}
                          {hiddenCount === 1 ? "reply" : "replies"}
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Inline Reply Composer */}
                {isComposerOnThisReview && replyComposer && (
                  <div className="flex gap-3 pt-1">
                    <div className="flex w-8 items-start justify-center pt-1.5 shrink-0">
                      <span className="h-2 w-2 rounded-full bg-brand-500" />
                    </div>
                    <form onSubmit={handlePostReply} className="flex-1 space-y-2">
                      <p className="text-[11px] text-slate-500">
                        Replying to{" "}
                        <span className="font-semibold text-brand-500">
                          @{replyComposer.replyingToUsername}
                        </span>
                      </p>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        autoFocus
                        value={replyBody}
                        onChange={(e) => {
                          setReplyBody(e.target.value);
                          if (replyError) setReplyError(null);
                        }}
                        placeholder="Post your reply..."
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />
                      {replyError && (
                        <p className="text-xs text-red-600 dark:text-red-400">{replyError}</p>
                      )}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyComposer(null);
                            setReplyBody("");
                            setReplyError(null);
                          }}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={postingReply || !replyBody.trim()}
                          className="inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                        >
                          {postingReply ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3 w-3" />
                          )}
                          <span>Reply</span>
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
