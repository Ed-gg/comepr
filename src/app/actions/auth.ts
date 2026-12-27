"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteUrlFromHeaders } from "@/lib/site-url";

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
  const username = String(formData.get("username") || "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") || "").trim();

  if (username.length < 3) {
    redirect(`/register?error=${encodeURIComponent("Username must be at least 3 characters.")}`);
  }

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

  const username = String(formData.get("username") || "").trim().toLowerCase();
  const full_name = String(formData.get("full_name") || "").trim();
  const bio = String(formData.get("bio") || "").trim();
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