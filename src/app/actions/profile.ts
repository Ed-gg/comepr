"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateUsername, validateUserContent } from "@/lib/username-moderation";

export async function updateProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const fullNameCheck = validateUserContent(String(formData.get("full_name") || ""), "Full name", 80);
  if (!fullNameCheck.ok) {
    redirect(`/settings?error=${encodeURIComponent(fullNameCheck.error || "Invalid full name.")}`);
  }
  const fullName = fullNameCheck.value || null;
  const rawUsername = String(formData.get("username") || "").trim();
  let username: string | null = null;
  if (rawUsername) {
    const check = validateUsername(rawUsername);
    if (!check.ok) {
      redirect(`/settings?error=${encodeURIComponent(check.error || "Invalid username.")}`);
    }
    username = check.username;
  }
  const bioCheck = validateUserContent(String(formData.get("bio") || ""), "Bio", 300);
  if (!bioCheck.ok) {
    redirect(`/settings?error=${encodeURIComponent(bioCheck.error || "Invalid bio.")}`);
  }
  const bio = bioCheck.value || null;

  const { error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: fullName,
        username,
        bio,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

  if (error) {
    redirect(
      `/settings?error=${encodeURIComponent(
        error.code === "23505" ? "That username is already taken." : error.message
      )}`
    );
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  if (username) revalidatePath(`/users/${username}`);
  redirect("/settings?saved=1");
}

function extractAvatarStoragePath(url: string | null | undefined, userId: string): string | null {
  if (!url) return null;
  const marker = "/storage/v1/object/public/avatars/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const path = url.slice(idx + marker.length).split("?")[0];
  return path.startsWith(`${userId}/`) ? path : null;
}

export async function saveAvatarUrl(avatarUrl: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again to update your profile picture." };

  const expectedPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${user.id}/`;
  if (!avatarUrl.startsWith(expectedPrefix)) {
    return { error: "Invalid profile picture URL." };
  }

  const { data: existing } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { error: error.message };

  const oldPath = extractAvatarStoragePath(existing?.avatar_url, user.id);
  if (oldPath && !avatarUrl.includes(oldPath)) {
    await supabase.storage.from("avatars").remove([oldPath]);
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return {};
}

export async function removeAvatar(): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again." };

  const { data: existing } = await supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: null, updated_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) return { error: error.message };

  const oldPath = extractAvatarStoragePath(existing?.avatar_url, user.id);
  if (oldPath) {
    await supabase.storage.from("avatars").remove([oldPath]);
  }

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return {};
}

export async function signOutUser() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}