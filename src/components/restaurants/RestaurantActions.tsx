"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Heart,
  Bookmark,
  FolderHeart,
  FolderPlus,
  Loader2,
  X,
  Star,
  Flag,
  Trash2,
  PenLine,
} from "lucide-react";
import {
  toggleFavorite,
  toggleWantToVisit,
  quickMarkVisited,
  unmarkVisited,
  saveVisitDetails,
  addToCollection,
  submitReport,
} from "@/app/actions/interactions";
import { FilterDropdown, type FilterDropdownOption } from "@/components/ui/FilterDropdown";

export interface LatestVisitDetails {
  id: string;
  visited_at: string;
  rating: number | null;
  estimated_spend: number | null;
  companions: string | null;
  private_notes: string | null;
  experience: string | null;
}

interface RestaurantActionsProps {
  restaurantId: string;
  slug: string;
  isLoggedIn: boolean;
  isVisited: boolean;
  visitCount: number;
  latestVisit?: LatestVisitDetails | null;
  isFavorite: boolean;
  isWantToVisit: boolean;
  userLists: { id: string; title: string }[];
  initialCollectionIds?: string[];
  communityRatingsEnabled?: boolean;
}

const STAR_VALUES = [1, 2, 3, 4, 5];

export function RestaurantActions({
  restaurantId,
  slug,
  isLoggedIn,
  isVisited,
  visitCount,
  latestVisit = null,
  isFavorite,
  isWantToVisit,
  userLists,
  initialCollectionIds = [],
  communityRatingsEnabled = false,
}: RestaurantActionsProps) {
  const [visitedState, setVisitedState] = useState(isVisited);
  const [activeVisitId, setActiveVisitId] = useState<string | null>(latestVisit?.id ?? null);
  const [activeVisitCount, setActiveVisitCount] = useState(visitCount);
  const [togglingVisit, setTogglingVisit] = useState(false);
  const [confirmUnvisit, setConfirmUnvisit] = useState(false);
  const [visitFeedback, setVisitFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [selectedRating, setSelectedRating] = useState<string>(
    latestVisit?.rating !== null && latestVisit?.rating !== undefined
      ? String(latestVisit.rating)
      : ""
  );

  const [selectedListId, setSelectedListId] = useState("");
  const [savedListIds, setSavedListIds] = useState<string[]>(initialCollectionIds);
  const [addingToList, setAddingToList] = useState(false);
  const [collectionFeedback, setCollectionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [showReportModal, setShowReportModal] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const collectionOptions = useMemo<FilterDropdownOption[]>(
    () =>
      userLists.map((list) => ({
        value: list.id,
        label: list.title,
        sublabel: savedListIds.includes(list.id) ? "Already in collection" : undefined,
      })),
    [userLists, savedListIds]
  );

  async function handleQuickVisit() {
    setTogglingVisit(true);
    setVisitFeedback(null);
    setConfirmUnvisit(false);
    try {
      const res = await quickMarkVisited(restaurantId, slug);
      if (res?.error) {
        setVisitFeedback({ type: "error", message: res.error });
      } else {
        setVisitedState(true);
        setActiveVisitId(res?.visitId ?? activeVisitId);
        setActiveVisitCount((c) => Math.max(1, c + 1));
        setVisitFeedback({
          type: "success",
          message: "Marked as visited! You can optionally add a rating or notes anytime.",
        });
      }
    } catch {
      setVisitFeedback({ type: "error", message: "Could not mark as visited." });
    } finally {
      setTogglingVisit(false);
    }
  }

  async function handleUnmarkVisited() {
    setTogglingVisit(true);
    setVisitFeedback(null);
    try {
      const res = await unmarkVisited(restaurantId, slug);
      if (res?.error) {
        setVisitFeedback({ type: "error", message: res.error });
      } else {
        setVisitedState(false);
        setActiveVisitId(null);
        setActiveVisitCount(0);
        setConfirmUnvisit(false);
        setShowDetailsModal(false);
        setSelectedRating("");
        setVisitFeedback({
          type: "success",
          message: "Removed from your visited places.",
        });
      }
    } catch {
      setVisitFeedback({ type: "error", message: "Could not remove visit." });
    } finally {
      setTogglingVisit(false);
    }
  }

  async function handleAddToCollection() {
    if (!selectedListId) return;
    const list = userLists.find((l) => l.id === selectedListId);
    setAddingToList(true);
    setCollectionFeedback(null);

    try {
      const fd = new FormData();
      fd.set("list_id", selectedListId);
      fd.set("restaurant_id", restaurantId);
      fd.set("slug", slug);

      const res = await addToCollection(fd);
      if (res?.error) {
        setCollectionFeedback({ type: "error", message: res.error });
      } else {
        setSavedListIds((prev) =>
          prev.includes(selectedListId) ? prev : [...prev, selectedListId]
        );
        setCollectionFeedback({
          type: "success",
          message: list ? `Added to "${list.title}"` : "Added to collection",
        });
        setSelectedListId("");
      }
    } catch (err) {
      setCollectionFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Could not add to collection.",
      });
    } finally {
      setAddingToList(false);
    }
  }

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="font-semibold">Track your visits</p>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Log in to mark restaurants visited, save to Want to Visit, and keep your personal food journal.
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
        {/* 1-Click Mark Visited / Remove Visited */}
        {!visitedState ? (
          <button
            type="button"
            disabled={togglingVisit}
            onClick={handleQuickVisit}
            className="inline-flex flex-1 min-w-[140px] items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            {togglingVisit ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>Mark Visited</span>
          </button>
        ) : (
          <div className="flex flex-1 flex-wrap gap-2 min-w-[240px]">
            <button
              type="button"
              disabled={togglingVisit}
              onClick={() => setConfirmUnvisit((prev) => !prev)}
              title="Click to remove from visited"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-visited-500 px-3.5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-visited-600 disabled:opacity-60"
            >
              {togglingVisit ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>
                Visited{activeVisitCount > 1 ? ` (${activeVisitCount})` : ""}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmUnvisit(false);
                setShowDetailsModal(true);
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-brand-400 hover:text-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-brand-500"
            >
              <PenLine className="h-4 w-4" />
              <span>{latestVisit?.rating ? `Rated ${latestVisit.rating}★` : "Rate / Details"}</span>
            </button>
          </div>
        )}

        {/* Favorite */}
        <form action={toggleFavorite.bind(null, restaurantId, slug)}>
          <button
            type="submit"
            title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
            aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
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
            aria-label={isWantToVisit ? "Remove from Want to Visit" : "Save to Want to Visit"}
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

      {/* Inline confirm for removing visited status */}
      {confirmUnvisit && visitedState && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <span>
            Remove from your visited places? This will also remove any journal notes linked to your visit.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={togglingVisit}
              onClick={handleUnmarkVisited}
              className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
            <button
              type="button"
              onClick={() => setConfirmUnvisit(false)}
              className="rounded-md px-2 py-1 font-medium hover:bg-red-100 dark:hover:bg-red-900/40"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Feedback for quick visit / remove */}
      {visitFeedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
            visitFeedback.type === "success"
              ? "bg-visited-50 text-visited-700 ring-1 ring-visited-500/30 dark:bg-slate-800 dark:text-emerald-300 dark:ring-emerald-900/60"
              : "bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900/60"
          }`}
        >
          <span className="flex items-center gap-1.5">
            {visitFeedback.type === "success" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            <span>{visitFeedback.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setVisitFeedback(null)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Add to Collection */}
      {userLists.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex items-stretch gap-2">
            <FilterDropdown
              value={selectedListId}
              onChange={(val) => {
                setSelectedListId(val);
                if (collectionFeedback) setCollectionFeedback(null);
              }}
              options={collectionOptions}
              placeholder="Add to collection..."
              searchPlaceholder="Search collections..."
              icon={<FolderHeart className="h-4 w-4" />}
              className="min-w-0 flex-1"
            />
            <button
              type="button"
              disabled={!selectedListId || addingToList}
              onClick={handleAddToCollection}
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl bg-brand-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {addingToList ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderPlus className="h-3.5 w-3.5" />
              )}
              <span>Add</span>
            </button>
          </div>

          {collectionFeedback && (
            <div
              role="status"
              className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                collectionFeedback.type === "success"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900/60"
                  : "bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900/60"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {collectionFeedback.type === "success" && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">{collectionFeedback.message}</span>
              </span>
              {collectionFeedback.type === "success" && (
                <Link
                  href="/my-places?tab=collections"
                  className="shrink-0 font-semibold underline hover:opacity-80"
                >
                  View
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* Subtle Report Issue link */}
      <div className="flex items-center justify-end pt-1">
        <button
          type="button"
          onClick={() => {
            setReportFeedback(null);
            setShowReportModal(true);
          }}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-brand-500 transition-colors"
        >
          <Flag className="h-3 w-3" /> Report an issue
        </button>
      </div>

      {/* Optional Visit Details Modal (separate from marking visited) */}
      {showDetailsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold">Rate &amp; Log Visit Details</h3>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              {communityRatingsEnabled
                ? "Your personal journal notes stay private by default."
                : "Saved privately to your personal food journal (community ratings are currently paused)."}
            </p>

            <form
              action={async (fd) => {
                setSavingDetails(true);
                const res = await saveVisitDetails(fd);
                setSavingDetails(false);
                if (res?.error) {
                  setVisitFeedback({ type: "error", message: res.error });
                } else {
                  setShowDetailsModal(false);
                  setVisitFeedback({
                    type: "success",
                    message: "Visit details saved to your journal!",
                  });
                }
              }}
              className="space-y-3"
            >
              <input type="hidden" name="restaurant_id" value={restaurantId} />
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="visit_id" value={activeVisitId ?? ""} />

              {/* Quick Star Rating Picker */}
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Personal Rating (optional)
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    {STAR_VALUES.map((star) => {
                      const active = Number(selectedRating) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            setSelectedRating(selectedRating === String(star) ? "" : String(star))
                          }
                          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              active
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300 dark:text-slate-600"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="5"
                    name="rating"
                    value={selectedRating}
                    onChange={(e) => setSelectedRating(e.target.value)}
                    placeholder="4.5"
                    className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Date Visited</label>
                  <input
                    type="date"
                    name="visited_at"
                    required
                    defaultValue={latestVisit?.visited_at || new Date().toISOString().slice(0, 10)}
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
                    defaultValue={
                      latestVisit?.estimated_spend !== null &&
                      latestVisit?.estimated_spend !== undefined
                        ? String(latestVisit.estimated_spend)
                        : ""
                    }
                    placeholder="25.00"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Visited With (optional)</label>
                <input
                  type="text"
                  name="companions"
                  defaultValue={latestVisit?.companions ?? ""}
                  placeholder="Family, friends, solo..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Journal Notes</label>
                <textarea
                  name="experience"
                  rows={2}
                  defaultValue={latestVisit?.experience ?? ""}
                  placeholder="What did you order or love?"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Private Notes (optional)</label>
                <textarea
                  name="private_notes"
                  rows={2}
                  defaultValue={latestVisit?.private_notes ?? ""}
                  placeholder="Parking tips, best table, etc."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              {isWantToVisit && (
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" name="remove_from_want" defaultChecked />
                  <span>Move out of Want-to-Visit list</span>
                </label>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingDetails}
                  className="flex-1 rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
                >
                  {savingDetails ? "Saving..." : "Save Details"}
                </button>
                <button
                  type="button"
                  disabled={togglingVisit}
                  onClick={handleUnmarkVisited}
                  title="Remove from visited"
                  className="inline-flex items-center justify-center rounded-lg border border-red-200 px-3 py-2.5 text-red-500 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Issue Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold">Report an Issue</h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Help keep ComePR accurate. Reports go directly to our moderation queue.
            </p>

            {reportFeedback ? (
              <div className="space-y-4">
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {reportFeedback}
                </p>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="w-full rounded-lg bg-brand-500 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                action={async (fd) => {
                  setSubmittingReport(true);
                  const res = await submitReport(fd);
                  setSubmittingReport(false);
                  if (res?.error) {
                    setReportFeedback(res.error);
                  } else {
                    setReportFeedback("Thanks! Your report has been sent to the moderators.");
                  }
                }}
                className="space-y-3"
              >
                <input type="hidden" name="restaurant_id" value={restaurantId} />
                <div>
                  <label className="block text-xs font-medium mb-1">Reason</label>
                  <select
                    name="reason"
                    defaultValue="wrong_info"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="wrong_info">Incorrect information</option>
                    <option value="closed">Permanently closed</option>
                    <option value="duplicate">Duplicate listing</option>
                    <option value="inappropriate">Inappropriate content</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Details (optional)</label>
                  <textarea
                    name="details"
                    rows={3}
                    placeholder="Share anything that helps moderators review this quickly..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="w-full rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
                >
                  {submittingReport ? "Submitting..." : "Submit Report"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
