"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function toggleFollow(
  targetUserId: string,
  targetUsername?: string
): Promise<{ ok?: boolean; following?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in to follow people." };
  }

  if (user.id === targetUserId) {
    return { error: "You cannot follow yourself." };
  }

  const { data: existing, error: checkErr } = await supabase
    .from("user_follows")
    .select("follower_id")
    .eq("follower_id", user.id)
    .eq("following_id", targetUserId)
    .maybeSingle();

  if (checkErr) {
    return {
      error: checkErr.message.includes("user_follows")
        ? "Follow system isn't enabled yet — please run supabase/migrations/011_follows_and_public_profiles.sql in Supabase."
        : checkErr.message,
    };
  }

  if (existing) {
    const { error } = await supabase
      .from("user_follows")
      .delete()
      .eq("follower_id", user.id)
      .eq("following_id", targetUserId);
    if (error) return { error: error.message };

    revalidatePath("/friends");
    if (targetUsername) revalidatePath(`/users/${targetUsername}`);
    return { ok: true, following: false };
  }

  const { error } = await supabase
    .from("user_follows")
    .insert({ follower_id: user.id, following_id: targetUserId });

  if (error) return { error: error.message };

  revalidatePath("/friends");
  if (targetUsername) revalidatePath(`/users/${targetUsername}`);
  return { ok: true, following: true };
}
