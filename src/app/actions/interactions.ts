"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/notifications";
import { getSiteUrl } from "@/lib/site-url";
import { getSiteSettings } from "@/lib/site-settings";
import { invalidateCatalogCache } from "@/lib/restaurants-server";
import { validateUserContent } from "@/lib/username-moderation";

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

// ---------------- VISITS (Quick mark/unmark + separate optional details) ----------------
export async function quickMarkVisited(
  restaurantId: string,
  slug: string
): Promise<{ ok?: boolean; error?: string; visitId?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to mark places visited." };

  const { data: inserted, error } = await supabase
    .from("visits")
    .insert({
      user_id: user.id,
      restaurant_id: restaurantId,
      visited_at: new Date().toISOString().slice(0, 10),
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { error: error?.message || "Failed to mark restaurant as visited." };
  }

  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/visited");
  revalidatePath("/my-places");
  revalidatePath("/explore");
  revalidatePath("/stats");
  return { ok: true, visitId: inserted.id };
}

export async function unmarkVisited(
  restaurantId: string,
  slug: string
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to update your visits." };

  const { error } = await supabase
    .from("visits")
    .delete()
    .eq("user_id", user.id)
    .eq("restaurant_id", restaurantId);

  if (error) {
    return { error: error.message || "Failed to remove visit." };
  }

  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/visited");
  revalidatePath("/my-places");
  revalidatePath("/journal");
  revalidatePath("/explore");
  revalidatePath("/stats");
  return { ok: true };
}

export async function saveVisitDetails(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to save visit details." };

  const restaurantId = String(formData.get("restaurant_id") || "");
  const slug = String(formData.get("slug") || "");
  const visitIdRaw = String(formData.get("visit_id") || "").trim();
  const visitedAt = String(formData.get("visited_at") || new Date().toISOString().slice(0, 10));
  const ratingRaw = formData.get("rating");
  const ratingParsed = ratingRaw && String(ratingRaw) !== "" ? Number(ratingRaw) : null;
  const rating =
    ratingParsed !== null && Number.isFinite(ratingParsed) && ratingParsed >= 0.5 && ratingParsed <= 5
      ? Math.round(ratingParsed * 2) / 2
      : null;
  const spendRaw = formData.get("estimated_spend");
  const spendParsed = spendRaw && String(spendRaw) !== "" ? Number(spendRaw) : null;
  const estimatedSpend =
    spendParsed !== null && Number.isFinite(spendParsed) && spendParsed >= 0 ? spendParsed : null;
  const companions = String(formData.get("companions") || "").trim() || null;
  const privateNotes = String(formData.get("private_notes") || "").trim() || null;
  const experience = String(formData.get("experience") || "").trim() || null;
  const removeFromWant = formData.get("remove_from_want") === "on";

  if (!restaurantId) return { error: "Missing restaurant reference." };

  let visitId = visitIdRaw;

  if (visitId) {
    const { error: updateErr } = await supabase
      .from("visits")
      .update({
        visited_at: visitedAt,
        rating,
        estimated_spend: estimatedSpend,
        companions,
        private_notes: privateNotes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", visitId)
      .eq("user_id", user.id);

    if (updateErr) return { error: updateErr.message };
  } else {
    const { data: inserted, error: insertErr } = await supabase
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
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return { error: insertErr?.message || "Failed to save visit." };
    }
    visitId = inserted.id;
  }

  // Upsert linked private food journal entry
  const { data: existingJournal } = await supabase
    .from("food_journal_entries")
    .select("id")
    .eq("user_id", user.id)
    .eq("visit_id", visitId)
    .maybeSingle();

  if (existingJournal) {
    await supabase
      .from("food_journal_entries")
      .update({
        visit_date: visitedAt,
        rating,
        experience,
        price_paid: estimatedSpend,
        companions,
        private_notes: privateNotes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingJournal.id)
      .eq("user_id", user.id);
  } else if (rating !== null || estimatedSpend !== null || companions || experience || privateNotes) {
    await supabase.from("food_journal_entries").insert({
      user_id: user.id,
      restaurant_id: restaurantId,
      visit_id: visitId,
      visit_date: visitedAt,
      rating,
      experience,
      price_paid: estimatedSpend,
      companions,
      private_notes: privateNotes,
      is_public: false,
    });
  }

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
  revalidatePath("/my-places");
  revalidatePath("/journal");
  revalidatePath("/explore");
  revalidatePath("/stats");
  return { ok: true };
}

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

  const settings = await getSiteSettings();
  if (!settings.community_ratings_enabled) {
    throw new Error("Community ratings are currently paused.");
  }

  const restaurantId = String(formData.get("restaurant_id"));
  const slug = String(formData.get("slug") || "");
  const ratingRaw = Number(formData.get("rating"));
  if (!Number.isFinite(ratingRaw) || ratingRaw < 0.5 || ratingRaw > 5) {
    throw new Error("Rating must be between 0.5 and 5.0.");
  }
  const rating = Math.round(ratingRaw * 2) / 2;
  const titleCheck = validateUserContent(String(formData.get("title") || ""), "Review headline", 120);
  if (!titleCheck.ok) {
    throw new Error(titleCheck.error || "Invalid review headline.");
  }
  const bodyCheck = validateUserContent(String(formData.get("body") || ""), "Review", 2000);
  if (!bodyCheck.ok) {
    throw new Error(bodyCheck.error || "Invalid review text.");
  }
  const title = titleCheck.value || null;
  const body = bodyCheck.value || null;
  const privateNotes = String(formData.get("private_notes") || "").trim().slice(0, 2000) || null;

  const { error } = await supabase.from("reviews").upsert(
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

  if (error) throw new Error(error.message);

  invalidateCatalogCache();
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
  invalidateCatalogCache();
  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/explore");
  revalidatePath("/rankings");
}

// ---------------- REVIEW REPLIES (X/Twitter-style threads) ----------------
export async function createReviewReply(formData: FormData): Promise<{
  ok?: boolean;
  error?: string;
  reply?: {
    id: string;
    review_id: string;
    parent_reply_id: string | null;
    user_id: string;
    body: string;
    created_at: string;
    author: {
      username: string;
      full_name: string | null;
      avatar_url: string | null;
      role: string;
    };
  };
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to reply." };

  const settings = await getSiteSettings();
  if (!settings.community_ratings_enabled) {
    return { error: "Community reviews are currently paused." };
  }

  const reviewId = String(formData.get("review_id") || "").trim();
  const parentReplyId = String(formData.get("parent_reply_id") || "").trim() || null;
  const slug = String(formData.get("slug") || "").trim();
  if (!reviewId) return { error: "Missing review reference." };
  const replyCheck = validateUserContent(String(formData.get("body") || ""), "Reply", 1000);
  if (!replyCheck.ok) return { error: replyCheck.error || "Invalid reply." };
  const body = replyCheck.value;
  if (body.length < 1) return { error: "Reply cannot be empty." };

  const { data: inserted, error } = await supabase
    .from("review_replies")
    .insert({
      review_id: reviewId,
      parent_reply_id: parentReplyId,
      user_id: user.id,
      body,
    })
    .select("id, review_id, parent_reply_id, user_id, body, created_at")
    .single();

  if (error || !inserted) {
    return {
      error: error?.message.includes("review_replies")
        ? "Replies aren't enabled yet — please run supabase/migrations/010_review_replies.sql in Supabase."
        : error?.message || "Failed to post reply.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, full_name, avatar_url, role")
    .eq("id", user.id)
    .maybeSingle();

  if (slug) revalidatePath(`/restaurants/${slug}`);

  return {
    ok: true,
    reply: {
      id: inserted.id,
      review_id: inserted.review_id,
      parent_reply_id: inserted.parent_reply_id,
      user_id: inserted.user_id,
      body: inserted.body,
      created_at: inserted.created_at,
      author: {
        username: profile?.username ?? "user",
        full_name: profile?.full_name ?? null,
        avatar_url: profile?.avatar_url ?? null,
        role: profile?.role ?? "user",
      },
    },
  };
}

export async function deleteReviewReply(
  replyId: string,
  slug: string
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in." };

  const { error } = await supabase
    .from("review_replies")
    .delete()
    .eq("id", replyId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  if (slug) revalidatePath(`/restaurants/${slug}`);
  return { ok: true };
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

// ---------------- REPORTS (Feed Admin Moderation Queue) ----------------
const ALLOWED_REPORT_REASONS = new Set([
  "closed",
  "duplicate",
  "wrong_info",
  "inappropriate",
  "other",
]);

export async function submitReport(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to submit a report." };

  const restaurantId = String(formData.get("restaurant_id") || "");
  const reason = String(formData.get("reason") || "wrong_info");
  const details = String(formData.get("details") || "").trim().slice(0, 1000) || null;

  if (!restaurantId) return { error: "Missing restaurant ID." };
  if (!ALLOWED_REPORT_REASONS.has(reason)) return { error: "Invalid report reason." };

  const { error } = await supabase.from("reports").insert({
    restaurant_id: restaurantId,
    reported_by: user.id,
    reason,
    details,
  });

  if (error) return { error: error.message || "Failed to submit report." };

  void notifyAdmin({
    title: `ComePR: Restaurant Report (${reason})`,
    body: details || "A user reported a restaurant listing for review.",
    priority: "high",
    tags: ["warning"],
    clickUrl: `${getSiteUrl()}/admin`,
  });

  revalidatePath("/admin");
  return { ok: true };
}