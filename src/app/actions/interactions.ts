"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") +
    "-" +
    Math.floor(Math.random() * 9000 + 1000)
  );
}

// ---------------- FAVORITES ----------------
export async function toggleFavorite(restaurantId: string, slug: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: existing } = await supabase
    .from("favorites")
    .select("restaurant_id")
    .eq("user_id", user.id)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("restaurant_id", restaurantId);
  } else {
    await supabase
      .from("favorites")
      .insert({ user_id: user.id, restaurant_id: restaurantId });
  }

  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/favorites");
  revalidatePath("/explore");
}

// ---------------- WANT TO VISIT ----------------
export async function toggleWantToVisit(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const restaurantId = String(formData.get("restaurant_id"));
  const slug = String(formData.get("slug") || "");
  const priority = String(formData.get("priority") || "medium");
  const notes = String(formData.get("notes") || "").trim() || null;

  const { data: existing } = await supabase
    .from("want_to_visit")
    .select("id")
    .eq("user_id", user.id)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();

  if (existing) {
    await supabase.from("want_to_visit").delete().eq("id", existing.id);
  } else {
    await supabase.from("want_to_visit").insert({
      user_id: user.id,
      restaurant_id: restaurantId,
      priority,
      notes,
    });
  }

  if (slug) revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/want-to-visit");
  revalidatePath("/explore");
}

export async function removeWantToVisit(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.from("want_to_visit").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/want-to-visit");
  revalidatePath("/explore");
}

// ---------------- VISITS (supports multiple visits) ----------------
export async function logVisit(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const restaurantId = String(formData.get("restaurant_id"));
  const slug = String(formData.get("slug") || "");
  const visitedAt = String(formData.get("visited_at") || new Date().toISOString().slice(0, 10));
  const ratingRaw = formData.get("rating");
  const rating = ratingRaw && String(ratingRaw) !== "" ? Number(ratingRaw) : null;
  const spendRaw = formData.get("estimated_spend");
  const estimatedSpend = spendRaw && String(spendRaw) !== "" ? Number(spendRaw) : null;
  const companions = String(formData.get("companions") || "").trim() || null;
  const privateNotes = String(formData.get("private_notes") || "").trim() || null;
  const experience = String(formData.get("experience") || "").trim() || null;
  const removeFromWant = formData.get("remove_from_want") === "on";

  const { data: visit, error } = await supabase
    .from("visits")
    .insert({
      user_id: user.id,
      restaurant_id: restaurantId,
      visited_at: visitedAt,
      rating,
      estimated_spend: estimatedSpend,
      companions,
      private_notes: privateNotes,
    })
    .select()
    .single();

  if (error || !visit) {
    throw new Error(error?.message || "Failed to log visit");
  }

  // Create a linked private-by-default food journal entry
  await supabase.from("food_journal_entries").insert({
    user_id: user.id,
    restaurant_id: restaurantId,
    visit_id: visit.id,
    visit_date: visitedAt,
    rating,
    experience,
    price_paid: estimatedSpend,
    companions,
    private_notes: privateNotes,
    is_public: false,
  });

  // Optionally remove from Want-to-Visit without losing history
  if (removeFromWant) {
    await supabase
      .from("want_to_visit")
      .delete()
      .eq("user_id", user.id)
      .eq("restaurant_id", restaurantId);
  }

  if (slug) revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/visited");
  revalidatePath("/want-to-visit");
  revalidatePath("/journal");
  revalidatePath("/explore");
}

// ---------------- REVIEWS & RATINGS ----------------
export async function upsertReview(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const restaurantId = String(formData.get("restaurant_id"));
  const slug = String(formData.get("slug") || "");
  const rating = Number(formData.get("rating"));
  const title = String(formData.get("title") || "").trim() || null;
  const body = String(formData.get("body") || "").trim() || null;
  const privateNotes = String(formData.get("private_notes") || "").trim() || null;

  await supabase.from("reviews").upsert(
    {
      user_id: user.id,
      restaurant_id: restaurantId,
      rating,
      title,
      body,
      private_notes: privateNotes,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,restaurant_id" }
  );

  if (slug) revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/explore");
  revalidatePath("/rankings");
}

export async function deleteReview(reviewId: string, slug: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.from("reviews").delete().eq("id", reviewId).eq("user_id", user.id);
  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/explore");
  revalidatePath("/rankings");
}

// ---------------- CUSTOM COLLECTIONS ----------------
export async function createCollection(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const title = String(formData.get("title") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const isPublic = formData.get("is_public") === "on";

  if (!title) return;

  await supabase.from("custom_lists").insert({
    user_id: user.id,
    title,
    slug: slugify(title),
    description,
    is_public: isPublic,
  });

  revalidatePath("/collections");
  revalidatePath("/my-places");
}

export async function deleteCollection(listId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.from("custom_lists").delete().eq("id", listId).eq("user_id", user.id);
  revalidatePath("/collections");
  revalidatePath("/my-places");
}

export async function addToCollection(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to add to a collection." };

  const listId = String(formData.get("list_id") || "");
  const restaurantId = String(formData.get("restaurant_id") || "");
  const slug = String(formData.get("slug") || "");

  if (!listId || !restaurantId) return { error: "Please select a collection." };

  const { error } = await supabase.from("list_items").upsert(
    { list_id: listId, restaurant_id: restaurantId },
    { onConflict: "list_id,restaurant_id" }
  );

  if (error) return { error: error.message };

  if (slug) revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/collections");
  revalidatePath("/my-places");
  return { ok: true };
}

export async function removeFromCollection(listId: string, restaurantId: string, listSlug: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("list_items")
    .delete()
    .eq("list_id", listId)
    .eq("restaurant_id", restaurantId);

  revalidatePath(`/collections/${listSlug}`);
  revalidatePath("/my-places");
}