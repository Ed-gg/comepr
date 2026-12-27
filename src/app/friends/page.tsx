import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import {
  FriendsClient,
  type FriendCollectionCard,
  type FriendUserCard,
} from "@/components/friends/FriendsClient";

export const dynamic = "force-dynamic";

export default async function FriendsPage() {
  const supabase = await createClient();
  const viewer = await getCurrentUser();

  const [
    { data: profilesRaw },
    { data: publicListsRaw },
    followingRes,
    followersRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url, bio, role")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("custom_lists")
      .select(
        "id, user_id, title, slug, description, list_items(count), owner:profiles(username, full_name, avatar_url, role)"
      )
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(200),
    viewer
      ? supabase
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", viewer.id)
      : Promise.resolve({ data: [], error: null }),
    viewer
      ? supabase
          .from("user_follows")
          .select("follower_id")
          .eq("following_id", viewer.id)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const migrationReady = !followingRes.error && !followersRes.error;

  const listCountByUser = new Map<string, number>();
  for (const list of publicListsRaw ?? []) {
    listCountByUser.set(list.user_id, (listCountByUser.get(list.user_id) ?? 0) + 1);
  }

  const allUsers: FriendUserCard[] = (profilesRaw ?? []).map((p) => ({
    id: p.id,
    username: p.username,
    full_name: p.full_name,
    avatar_url: p.avatar_url,
    bio: p.bio,
    role: p.role,
    public_collections_count: listCountByUser.get(p.id) ?? 0,
  }));

  const followingIdSet = new Set(
    !followingRes.error ? (followingRes.data ?? []).map((r) => r.following_id) : []
  );
  const followerIdSet = new Set(
    !followersRes.error ? (followersRes.data ?? []).map((r) => r.follower_id) : []
  );

  const following = allUsers.filter((u) => followingIdSet.has(u.id));
  const followers = allUsers.filter((u) => followerIdSet.has(u.id));

  const friendCollections: FriendCollectionCard[] = (publicListsRaw ?? [])
    .filter((list) => followingIdSet.has(list.user_id))
    .map((list) => {
      const owner = list.owner as unknown as {
        username?: string;
        full_name?: string | null;
        avatar_url?: string | null;
        role?: string;
      } | null;
      const counts = list.list_items as unknown as { count: number }[] | null;
      return {
        id: list.id,
        title: list.title,
        slug: list.slug,
        description: list.description,
        item_count: counts?.[0]?.count ?? 0,
        owner_username: owner?.username ?? "user",
        owner_name: owner?.full_name ?? null,
        owner_avatar: owner?.avatar_url ?? null,
        owner_role: owner?.role ?? "user",
      };
    });

  return (
    <FriendsClient
      currentUserId={viewer?.id ?? null}
      migrationReady={migrationReady}
      following={following}
      followers={followers}
      allUsers={allUsers}
      friendCollections={friendCollections}
    />
  );
}
