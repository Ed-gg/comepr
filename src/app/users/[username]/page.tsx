import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import { getCachedCatalog, hydrateCatalogRestaurant } from "@/lib/restaurants-server";
import {
  UserProfileClient,
  type ProfileCollectionRow,
  type ProfileMiniUser,
  type ProfileReviewRow,
} from "@/components/profile/UserProfileClient";
import type { Restaurant } from "@/types/database";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const decoded = decodeURIComponent(username).toLowerCase();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, full_name, bio")
    .ilike("username", decoded)
    .maybeSingle();

  if (!profile) return { title: "User Not Found" };
  const name = profile.full_name || `@${profile.username}`;
  return {
    title: `${name} (@${profile.username})`,
    description: profile.bio || `Check out ${name}'s reviews, collections, and food journey on ComePR.`,
  };
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const decoded = decodeURIComponent(username).trim().toLowerCase();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url, bio, role, created_at")
    .ilike("username", decoded)
    .maybeSingle();

  if (!profile) notFound();

  // Safely check ban status (graceful if migration 009 wasn't run)
  const { data: banRow } = await supabase
    .from("profiles")
    .select("is_banned")
    .eq("id", profile.id)
    .maybeSingle();

  const [viewer, catalog] = await Promise.all([getCurrentUser(), getCachedCatalog()]);

  let isViewerAdmin = false;
  if (viewer) {
    const { data: viewerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", viewer.id)
      .maybeSingle();
    isViewerAdmin = viewerProfile?.role === "admin";
  }

  const isSelf = Boolean(viewer && viewer.id === profile.id);
  const catalogById = new Map(catalog.restaurants.map((r) => [r.id, r]));

  const [
    { data: reviewsRaw },
    collectionsResult,
    followersRes,
    followingRes,
    visitedRpc,
    wantRpc,
  ] = await Promise.all([
    supabase
      .from("reviews")
      .select(
        "id, rating, title, body, created_at, restaurant:restaurants(name, slug, municipality:municipalities(name))"
      )
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(100),
    isSelf || isViewerAdmin
      ? supabase
          .from("custom_lists")
          .select("id, title, slug, description, is_public, list_items(count)")
          .eq("user_id", profile.id)
          .order("created_at", { ascending: false })
      : supabase
          .from("custom_lists")
          .select("id, title, slug, description, is_public, list_items(count)")
          .eq("user_id", profile.id)
          .eq("is_public", true)
          .order("created_at", { ascending: false }),
    supabase
      .from("user_follows")
      .select("follower:profiles!follower_id(id, username, full_name, avatar_url, bio, role)")
      .eq("following_id", profile.id)
      .limit(100),
    supabase
      .from("user_follows")
      .select("following:profiles!following_id(id, username, full_name, avatar_url, bio, role)")
      .eq("follower_id", profile.id)
      .limit(100),
    supabase.rpc("get_public_user_visited", { target_user_id: profile.id }),
    supabase.rpc("get_public_user_want_to_visit", { target_user_id: profile.id }),
  ]);

  const reviews: ProfileReviewRow[] = (reviewsRaw ?? []).map((r) => {
    const rest = r.restaurant as unknown as {
      name?: string;
      slug?: string;
      municipality?: { name?: string } | null;
    } | null;
    return {
      id: r.id,
      rating: Number(r.rating),
      title: r.title,
      body: r.body,
      created_at: r.created_at,
      restaurant_name: rest?.name ?? "Restaurant",
      restaurant_slug: rest?.slug ?? "",
      municipality_name: rest?.municipality?.name ?? "Puerto Rico",
    };
  });

  const collections: ProfileCollectionRow[] = (collectionsResult.data ?? []).map((list) => {
    const counts = list.list_items as unknown as { count: number }[] | null;
    return {
      id: list.id,
      title: list.title,
      slug: list.slug,
      description: list.description,
      is_public: Boolean(list.is_public),
      item_count: counts?.[0]?.count ?? 0,
    };
  });

  const followers: ProfileMiniUser[] = !followersRes.error
    ? (followersRes.data ?? [])
        .map((row) => row.follower as unknown as ProfileMiniUser | null)
        .filter((u): u is ProfileMiniUser => Boolean(u && u.id))
    : [];

  const following: ProfileMiniUser[] = !followingRes.error
    ? (followingRes.data ?? [])
        .map((row) => row.following as unknown as ProfileMiniUser | null)
        .filter((u): u is ProfileMiniUser => Boolean(u && u.id))
    : [];

  const initialFollowing = Boolean(
    viewer && followers.some((f) => f.id === viewer.id)
  );

  const visitedRestaurants: Restaurant[] = !visitedRpc.error && Array.isArray(visitedRpc.data)
    ? (visitedRpc.data as { restaurant_id: string }[])
        .map((row) => catalogById.get(row.restaurant_id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .map((r) => hydrateCatalogRestaurant(r, catalog.municipalityById))
    : [];

  const wantRestaurants: Restaurant[] = !wantRpc.error && Array.isArray(wantRpc.data)
    ? (wantRpc.data as { restaurant_id: string }[])
        .map((row) => catalogById.get(row.restaurant_id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .map((r) => hydrateCatalogRestaurant(r, catalog.municipalityById))
    : [];

  return (
    <UserProfileClient
      profile={{
        id: profile.id,
        username: profile.username,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        bio: profile.bio,
        role: profile.role,
        is_banned: Boolean((banRow as { is_banned?: boolean } | null)?.is_banned),
        created_at: profile.created_at,
      }}
      isSelf={isSelf}
      isViewerLoggedIn={Boolean(viewer)}
      isViewerAdmin={isViewerAdmin}
      initialFollowing={initialFollowing}
      followersCount={followers.length}
      followingCount={following.length}
      reviews={reviews}
      visitedRestaurants={visitedRestaurants}
      wantRestaurants={wantRestaurants}
      collections={collections}
      followers={followers}
      following={following}
    />
  );
}
