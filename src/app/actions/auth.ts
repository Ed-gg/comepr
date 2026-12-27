"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrlFromHeaders } from "@/lib/site-url";
import { validateUsername, validateUserContent } from "@/lib/username-moderation";

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const next = String(formData.get("next") || "/");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/", "layout");
  redirect(safeNext);
}

export async function signUp(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const usernameRaw = String(formData.get("username") || "");
  const usernameCheck = validateUsername(usernameRaw);
  if (!usernameCheck.ok) {
    redirect(`/register?error=${encodeURIComponent(usernameCheck.error || "Invalid username.")}`);
  }
  const username = usernameCheck.username;
  const fullName = String(formData.get("full_name") || "").trim();

  const siteUrl = getSiteUrlFromHeaders(await headers());

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?flow=verify`,
      data: { username, full_name: fullName || username },
    },
  });

  if (error) {
    redirect(`/register?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/", "layout");

  if (!data.session) {
    redirect(`/register?verify=1&email=${encodeURIComponent(email)}`);
  }

  redirect("/?welcome=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function updateProfileSettings(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const usernameCheck = validateUsername(String(formData.get("username") || ""));
  if (!usernameCheck.ok) {
    redirect(`/settings?error=${encodeURIComponent(usernameCheck.error || "Invalid username.")}`);
  }
  const username = usernameCheck.username;
  const fullNameCheck = validateUserContent(String(formData.get("full_name") || ""), "Full name", 80);
  if (!fullNameCheck.ok) {
    redirect(`/settings?error=${encodeURIComponent(fullNameCheck.error || "Invalid full name.")}`);
  }
  const full_name = fullNameCheck.value;
  const bioCheck = validateUserContent(String(formData.get("bio") || ""), "Bio", 300);
  if (!bioCheck.ok) {
    redirect(`/settings?error=${encodeURIComponent(bioCheck.error || "Invalid bio.")}`);
  }
  const bio = bioCheck.value;
  const home_municipality_id = formData.get("home_municipality_id")
    ? Number(formData.get("home_municipality_id"))
    : null;
  const default_journal_public = formData.get("default_journal_public") === "on";

  const { error } = await supabase
    .from("profiles")
    .update({
      username,
      full_name,
      bio,
      home_municipality_id,
      default_journal_public,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    redirect(`/settings?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/", "layout");
  redirect("/settings?saved=1");
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient();
  const password = String(formData.get("new_password") || "");

  if (password.length < 6) {
    redirect(`/settings?error=${encodeURIComponent("Password must be at least 6 characters.")}`);
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    redirect(`/settings?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/settings?password_saved=1");
}