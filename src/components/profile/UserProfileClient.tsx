"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Bookmark,
  FolderHeart,
  MessageSquare,
  Users,
  Trash2,
  UserX,
  UserCheck,
  Globe,
  Lock,
  Settings,
  ShieldCheck,
  Calendar,
} from "lucide-react";
import { Avatar } from "@/components/profile/Avatar";
import { AdminBadge } from "@/components/profile/AdminBadge";
import { FollowButton } from "@/components/profile/FollowButton";
import { RestaurantCard } from "@/components/restaurants/RestaurantCard";
import { StarRating } from "@/components/restaurants/StarRating";
import { banUserAdmin, moderateDeleteReview } from "@/app/actions/admin";
import type { Restaurant } from "@/types/database";

export interface ProfileReviewRow {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  created_at: string;
  restaurant_name: string;
  restaurant_slug: string;
  municipality_name: string;
}

export interface ProfileCollectionRow {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  is_public: boolean;
  item_count: number;
}

export interface ProfileMiniUser {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: string;
}

interface UserProfileClientProps {
  profile: {
    id: string;
    username: string;
    full_name: string | null;
    avatar_url: string | null;
    bio: string | null;
    role: string;
    is_banned: boolean;
    created_at: string;
  };
  isSelf: boolean;
  isViewerLoggedIn: boolean;
  isViewerAdmin: boolean;
  initialFollowing: boolean;
  followersCount: number;
  followingCount: number;
  reviews: ProfileReviewRow[];
  visitedRestaurants: Restaurant[];
  wantRestaurants: Restaurant[];
  collections: ProfileCollectionRow[];
  followers: ProfileMiniUser[];
  following: ProfileMiniUser[];
}

type ProfileTab = "reviews" | "visited" | "collections" | "want" | "following" | "followers";

export function UserProfileClient({
  profile,
  isSelf,
  isViewerLoggedIn,
  isViewerAdmin,
  initialFollowing,
  followersCount: initialFollowersCount,
  followingCount,
  reviews: initialReviews,
  visitedRestaurants,
  wantRestaurants,
  collections,
  followers,
  following,
}: UserProfileClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>(
    initialReviews.length > 0
      ? "reviews"
      : visitedRestaurants.length > 0
      ? "visited"
      : collections.length > 0
      ? "collections"
      : "want"
  );
  const [followersCount, setFollowersCount] = useState(initialFollowersCount);
  const [reviews, setReviews] = useState(initialReviews);
  const [isBanned, setIsBanned] = useState(profile.is_banned);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const displayName = profile.full_name || `@${profile.username}`;

  const tabs: { id: ProfileTab; label: string; count: number; icon: typeof MessageSquare }[] = [
    { id: "reviews", label: "Reviews", count: reviews.length, icon: MessageSquare },
    { id: "visited", label: "Visited", count: visitedRestaurants.length, icon: Check },
    { id: "collections", label: "Collections", count: collections.length, icon: FolderHeart },
    { id: "want", label: "Want to Visit", count: wantRestaurants.length, icon: Bookmark },
    { id: "following", label: "Following", count: followingCount, icon: Users },
    { id: "followers", label: "Followers", count: followersCount, icon: Users },
  ];

  async function handleAdminToggleBan() {
    const nextBanned = !isBanned;
    if (
      nextBanned &&
      !confirm(`Ban @${profile.username}? They will not be able to sign in.`)
    ) {
      return;
    }
    setBusyId("ban");
    setFeedback(null);
    const res = await banUserAdmin(profile.id, profile.username, nextBanned);
    setBusyId(null);
    if (res.error) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setIsBanned(nextBanned);
    setFeedback({
      type: "success",
      text: nextBanned ? `Banned @${profile.username}.` : `Unbanned @${profile.username}.`,
    });
    router.refresh();
  }

  async function handleDeleteReview(rev: ProfileReviewRow) {
    if (!confirm("Delete this review and its replies?")) return;
    setBusyId(rev.id);
    setFeedback(null);
    const res = await moderateDeleteReview(rev.id, rev.restaurant_slug, profile.username);
    setBusyId(null);
    if (res.error) {
      setFeedback({ type: "error", text: res.error });
      return;
    }
    setReviews((prev) => prev.filter((r) => r.id !== rev.id));
    setFeedback({ type: "success", text: "Review deleted." });
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Profile Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <Avatar src={profile.avatar_url} name={displayName} size="lg" />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white truncate">
                  {displayName}
                </h1>
                {profile.role === "admin" && <AdminBadge size="sm" />}
                {isBanned && (
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-red-700 dark:bg-red-950/60 dark:text-red-300">
                    Banned
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                @{profile.username}
              </p>
              {profile.bio && (
                <p className="max-w-xl text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap pt-1">
                  {profile.bio}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setActiveTab("following")}
                  className="hover:text-brand-500"
                >
                  <strong className="text-slate-900 dark:text-white">{followingCount}</strong>{" "}
                  Following
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("followers")}
                  className="hover:text-brand-500"
                >
                  <strong className="text-slate-900 dark:text-white">{followersCount}</strong>{" "}
                  {followersCount === 1 ? "Follower" : "Followers"}
                </button>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  Joined {new Date(profile.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isSelf ? (
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Settings className="h-4 w-4" /> Edit Profile
              </Link>
            ) : (
              <FollowButton
                targetUserId={profile.id}
                targetUsername={profile.username}
                initialFollowing={initialFollowing}
                isLoggedIn={isViewerLoggedIn}
                onToggle={(next) =>
                  setFollowersCount((c) => Math.max(0, c + (next ? 1 : -1)))
                }
              />
            )}

            {isViewerAdmin && !isSelf && (
              <>
                <button
                  type="button"
                  disabled={busyId === "ban"}
                  onClick={handleAdminToggleBan}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isBanned
                      ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                      : "border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                  }`}
                >
                  {isBanned ? (
                    <>
                      <UserCheck className="h-3.5 w-3.5" /> Unban
                    </>
                  ) : (
                    <>
                      <UserX className="h-3.5 w-3.5" /> Ban
                    </>
                  )}
                </button>
                <Link
                  href="/admin"
                  title="Open Admin Dashboard"
                  className="inline-flex items-center justify-center rounded-xl border border-amber-300 p-2 text-amber-600 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400"
                >
                  <ShieldCheck className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>

        {feedback && (
          <p
            className={`mt-4 rounded-lg px-3 py-2 text-xs font-medium ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-brand-500 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                  active ? "bg-white/25 text-white" : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* REVIEWS TAB */}
      {activeTab === "reviews" && (
        reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
            No public reviews posted yet.
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/restaurants/${rev.restaurant_slug}`}
                      className="text-base font-bold hover:text-brand-500"
                    >
                      {rev.restaurant_name}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {rev.municipality_name} • {new Date(rev.created_at).toLocaleDateString()}
                    </p>
                    <div className="mt-1">
                      <StarRating rating={rev.rating} size="sm" />
                    </div>
                  </div>
                  {isViewerAdmin && (
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => handleDeleteReview(rev)}
                      title="Delete review (Admin)"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                {rev.title && <p className="text-sm font-semibold">{rev.title}</p>}
                {rev.body && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {rev.body}
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* VISITED TAB */}
      {activeTab === "visited" && (
        visitedRestaurants.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
            No visited places shared yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visitedRestaurants.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} isVisited />
            ))}
          </div>
        )
      )}

      {/* COLLECTIONS TAB */}
      {activeTab === "collections" && (
        collections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
            No collections shared yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((list) => (
              <Link
                key={list.id}
                href={`/collections/${list.slug}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-brand-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-base truncate">{list.title}</h3>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium dark:bg-slate-800">
                      {list.is_public ? (
                        <Globe className="h-3 w-3 text-visited-500" />
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                      {list.is_public ? "Public" : "Private"}
                    </span>
                  </div>
                  {list.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {list.description}
                    </p>
                  )}
                </div>
                <p className="text-xs font-semibold text-brand-500">
                  {list.item_count} {list.item_count === 1 ? "place" : "places"} →
                </p>
              </Link>
            ))}
          </div>
        )
      )}

      {/* WANT TO VISIT TAB */}
      {activeTab === "want" && (
        wantRestaurants.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
            No want-to-visit places shared yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {wantRestaurants.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} isWantToVisit />
            ))}
          </div>
        )
      )}

      {/* FOLLOWING / FOLLOWERS TABS */}
      {(activeTab === "following" || activeTab === "followers") && (() => {
        const list = activeTab === "following" ? following : followers;
        return list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
            {activeTab === "following"
              ? "Not following anyone yet."
              : "No followers yet."}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((u) => (
              <Link
                key={u.id}
                href={`/users/${encodeURIComponent(u.username)}`}
                className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-brand-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <Avatar src={u.avatar_url} name={u.full_name || u.username} size="md" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1 font-semibold text-sm truncate">
                    <span className="truncate">{u.full_name || `@${u.username}`}</span>
                    {u.role === "admin" && <AdminBadge />}
                  </p>
                  <p className="text-xs text-slate-500">@{u.username}</p>
                  {u.bio && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {u.bio}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        );
      })()}
    </div>
  );
}
