"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Users, FolderHeart, Search, Globe, LogIn } from "lucide-react";
import { Avatar } from "@/components/profile/Avatar";
import { AdminBadge } from "@/components/profile/AdminBadge";
import { FollowButton } from "@/components/profile/FollowButton";

export interface FriendUserCard {
  id: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: string;
  public_collections_count: number;
}

export interface FriendCollectionCard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  item_count: number;
  owner_username: string;
  owner_name: string | null;
  owner_avatar: string | null;
  owner_role: string;
}

interface FriendsClientProps {
  currentUserId: string | null;
  migrationReady: boolean;
  following: FriendUserCard[];
  followers: FriendUserCard[];
  allUsers: FriendUserCard[];
  friendCollections: FriendCollectionCard[];
}

type FriendsTab = "following" | "collections" | "discover" | "followers";

export function FriendsClient({
  currentUserId,
  migrationReady,
  following: initialFollowing,
  followers,
  allUsers,
  friendCollections,
}: FriendsClientProps) {
  const isLoggedIn = Boolean(currentUserId);
  const [followingIds, setFollowingIds] = useState<Set<string>>(
    () => new Set(initialFollowing.map((u) => u.id))
  );
  const [activeTab, setActiveTab] = useState<FriendsTab>(
    isLoggedIn ? (initialFollowing.length > 0 ? "following" : "discover") : "discover"
  );
  const [searchQuery, setSearchQuery] = useState("");

  const followingList = useMemo(
    () => allUsers.filter((u) => followingIds.has(u.id)),
    [allUsers, followingIds]
  );

  const discoveredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (u.id === currentUserId) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        (u.full_name ?? "").toLowerCase().includes(q) ||
        (u.bio ?? "").toLowerCase().includes(q)
      );
    });
  }, [allUsers, currentUserId, searchQuery]);

  function handleFollowToggle(userId: string, nextFollowing: boolean) {
    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (nextFollowing) next.add(userId);
      else next.delete(userId);
      return next;
    });
  }

  const tabs: { id: FriendsTab; label: string; count?: number; icon: typeof Users }[] = [
    ...(isLoggedIn
      ? [
          {
            id: "following" as const,
            label: "Following",
            count: followingIds.size,
            icon: Users,
          },
          {
            id: "collections" as const,
            label: "Friends' Collections",
            count: friendCollections.length,
            icon: FolderHeart,
          },
        ]
      : []),
    { id: "discover", label: "Find People", icon: Search },
    ...(isLoggedIn
      ? [
          {
            id: "followers" as const,
            label: "Followers",
            count: followers.length,
            icon: Users,
          },
        ]
      : []),
  ];

  function renderUserCard(u: FriendUserCard) {
    const name = u.full_name || `@${u.username}`;
    const isSelf = u.id === currentUserId;
    return (
      <div
        key={u.id}
        className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/users/${encodeURIComponent(u.username)}`}
            className="flex items-start gap-3 min-w-0 flex-1 group"
          >
            <Avatar src={u.avatar_url} name={name} size="md" />
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-sm font-bold text-slate-900 group-hover:text-brand-500 dark:text-white truncate">
                <span className="truncate">{name}</span>
                {u.role === "admin" && <AdminBadge />}
              </p>
              <p className="text-xs text-slate-500">@{u.username}</p>
            </div>
          </Link>

          {!isSelf && (
            <FollowButton
              targetUserId={u.id}
              targetUsername={u.username}
              initialFollowing={followingIds.has(u.id)}
              isLoggedIn={isLoggedIn}
              size="sm"
              onToggle={(next) => handleFollowToggle(u.id, next)}
            />
          )}
        </div>

        {u.bio && (
          <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
            {u.bio}
          </p>
        )}

        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800">
          <span>
            {u.public_collections_count} public{" "}
            {u.public_collections_count === 1 ? "collection" : "collections"}
          </span>
          <Link
            href={`/users/${encodeURIComponent(u.username)}`}
            className="font-semibold text-brand-500 hover:underline"
          >
            View profile →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold flex items-center gap-2.5">
            <Users className="h-8 w-8 text-brand-500" />
            Friends
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Follow fellow food explorers across Puerto Rico, browse their profiles, and discover their public collections.
          </p>
        </div>
        {!isLoggedIn && (
          <Link
            href="/login?next=/friends"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            <LogIn className="h-4 w-4" /> Log in to follow
          </Link>
        )}
      </div>

      {!migrationReady && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          To enable following &amp; public activity tabs, run{" "}
          <code className="rounded bg-amber-200/70 px-1 py-0.5 font-mono dark:bg-amber-900/60">
            supabase/migrations/011_follows_and_public_profiles.sql
          </code>{" "}
          in your Supabase SQL editor.
        </div>
      )}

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
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                    active ? "bg-white/25 text-white" : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* FOLLOWING */}
      {activeTab === "following" && (
        followingList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
            <Users className="mx-auto h-10 w-10 text-slate-400" />
            <p className="mt-3 font-semibold">You&apos;re not following anyone yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Head over to Find People to follow food lovers and browse their collections.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("discover")}
              className="mt-4 rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
            >
              Find People
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {followingList.map(renderUserCard)}
          </div>
        )
      )}

      {/* FRIENDS' COLLECTIONS */}
      {activeTab === "collections" && (
        friendCollections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
            <FolderHeart className="mx-auto h-10 w-10 text-slate-400" />
            <p className="mt-3 font-semibold">No collections from people you follow yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Follow more people to see their public restaurant collections here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {friendCollections.map((list) => {
              const ownerDisplay = list.owner_name || `@${list.owner_username}`;
              return (
                <div
                  key={list.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-brand-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/collections/${list.slug}`}
                        className="text-base font-bold hover:text-brand-500"
                      >
                        {list.title}
                      </Link>
                      <Globe className="h-4 w-4 shrink-0 text-visited-500" />
                    </div>
                    {list.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                        {list.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Link
                      href={`/users/${encodeURIComponent(list.owner_username)}`}
                      className="flex items-center gap-2 min-w-0 hover:text-brand-500"
                    >
                      <Avatar src={list.owner_avatar} name={ownerDisplay} size="xs" />
                      <span className="flex items-center gap-1 text-xs font-medium truncate">
                        <span className="truncate">{ownerDisplay}</span>
                        {list.owner_role === "admin" && <AdminBadge />}
                      </span>
                    </Link>
                    <Link
                      href={`/collections/${list.slug}`}
                      className="shrink-0 text-xs font-semibold text-brand-500 hover:underline"
                    >
                      {list.item_count} {list.item_count === 1 ? "place" : "places"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* FIND PEOPLE */}
      {activeTab === "discover" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search people by name, @username, or bio..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          {discoveredUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
              No matching users found.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {discoveredUsers.map(renderUserCard)}
            </div>
          )}
        </div>
      )}

      {/* FOLLOWERS */}
      {activeTab === "followers" && (
        followers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
            <Users className="mx-auto h-10 w-10 text-slate-400" />
            <p className="mt-3 font-semibold">No followers yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Share your profile link so friends can follow your food journey!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {followers.map(renderUserCard)}
          </div>
        )
      )}
    </div>
  );
}
