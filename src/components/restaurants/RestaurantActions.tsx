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
} from "lucide-react";
import {
  toggleFavorite,
  toggleWantToVisit,
  logVisit,
  addToCollection,
} from "@/app/actions/interactions";
import { FilterDropdown, type FilterDropdownOption } from "@/components/ui/FilterDropdown";

interface RestaurantActionsProps {
  restaurantId: string;
  slug: string;
  isLoggedIn: boolean;
  isVisited: boolean;
  visitCount: number;
  isFavorite: boolean;
  isWantToVisit: boolean;
  userLists: { id: string; title: string }[];
  initialCollectionIds?: string[];
}

export function RestaurantActions({
  restaurantId,
  slug,
  isLoggedIn,
  isVisited,
  visitCount,
  isFavorite,
  isWantToVisit,
  userLists,
  initialCollectionIds = [],
}: RestaurantActionsProps) {
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [selectedListId, setSelectedListId] = useState("");
  const [savedListIds, setSavedListIds] = useState<string[]>(initialCollectionIds);
  const [addingToList, setAddingToList] = useState(false);
  const [collectionFeedback, setCollectionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const collectionOptions = useMemo<FilterDropdownOption[]>(
    () =>
      userLists.map((list) => ({
        value: list.id,
        label: list.title,
        sublabel: savedListIds.includes(list.id) ? "Already in collection" : undefined,
      })),
    [userLists, savedListIds]
  );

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
          message: list
            ? `Added to "${list.title}"`
            : "Added to collection",
        });
        setSelectedListId("");
      }
    } catch (err) {
      setCollectionFeedback({
        type: "error",
        message:
          err instanceof Error ? err.message : "Could not add to collection.",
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

      {/* Add to Collection (FilterDropdown-style menu + confirmation) */}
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
