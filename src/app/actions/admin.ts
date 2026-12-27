"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateCatalogCache } from "@/lib/restaurants-server";
import { invalidateSiteSettingsCache } from "@/lib/site-settings";
import { normalizeHex } from "@/lib/theme-presets";
import { notifyAdmin } from "@/lib/notifications";
import { getSiteUrl } from "@/lib/site-url";
import { validateUsername } from "@/lib/username-moderation";
import type { RestaurantStatus, UserRole } from "@/types/database";

const VALID_STATUSES = new Set<RestaurantStatus>([
  "open",
  "temporarily_closed",
  "permanently_closed",
  "unverified",
]);

const VALID_REPORT_STATUSES = new Set(["open", "reviewed", "resolved", "dismissed"]);

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated." as const, supabase: null, user: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return { error: "Admin access required." as const, supabase: null, user: null };
  }

  return { error: null, supabase, user };
}

async function logAudit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  actorId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  summary: string
) {
  try {
    await supabase.from("admin_audit_logs").insert({
      actor_id: actorId,
      action,
      target_type: targetType,
      target_id: targetId,
      summary,
    });
  } catch {
    // Non-fatal if migration 008 hasn't been applied yet
  }
}

export async function approveRestaurantAdmin(
  restaurantId: string,
  restaurantName: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase
    .from("restaurants")
    .update({ is_approved: true })
    .eq("id", restaurantId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "restaurant.approve",
    "restaurant",
    restaurantId,
    `Approved "${restaurantName}"`
  );

  invalidateCatalogCache();
  revalidatePath("/admin");
  revalidatePath("/explore");
  revalidatePath("/map");
  revalidatePath("/");
  return { ok: true };
}

export async function unapproveRestaurantAdmin(
  restaurantId: string,
  restaurantName: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase
    .from("restaurants")
    .update({ is_approved: false })
    .eq("id", restaurantId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "restaurant.hide",
    "restaurant",
    restaurantId,
    `Moved "${restaurantName}" back to pending review`
  );

  invalidateCatalogCache();
  revalidatePath("/admin");
  revalidatePath("/explore");
  revalidatePath("/map");
  revalidatePath("/");
  return { ok: true };
}

export async function rejectRestaurantAdmin(
  restaurantId: string,
  restaurantName: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase.from("restaurants").delete().eq("id", restaurantId);
  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "restaurant.delete",
    "restaurant",
    restaurantId,
    `Rejected / deleted "${restaurantName}"`
  );

  invalidateCatalogCache();
  revalidatePath("/admin");
  revalidatePath("/explore");
  revalidatePath("/map");
  revalidatePath("/");
  return { ok: true };
}

export async function updateRestaurantStatusAdmin(
  restaurantId: string,
  restaurantName: string,
  status: RestaurantStatus
): Promise<{ ok?: boolean; error?: string }> {
  if (!VALID_STATUSES.has(status)) return { error: "Invalid status value." };

  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase
    .from("restaurants")
    .update({ status })
    .eq("id", restaurantId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "restaurant.status",
    "restaurant",
    restaurantId,
    `Set "${restaurantName}" status to ${status.replace("_", " ")}`
  );

  invalidateCatalogCache();
  revalidatePath("/admin");
  revalidatePath("/explore");
  return { ok: true };
}

export async function toggleLocalBusinessAdmin(
  restaurantId: string,
  restaurantName: string,
  nextValue: boolean
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase
    .from("restaurants")
    .update({ is_local_business: nextValue })
    .eq("id", restaurantId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "restaurant.local_badge",
    "restaurant",
    restaurantId,
    `${nextValue ? "Enabled" : "Disabled"} Local PR badge for "${restaurantName}"`
  );

  invalidateCatalogCache();
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}

export async function updateReportStatusAdmin(
  reportId: string,
  status: string,
  restaurantId: string,
  restaurantName: string,
  restaurantAction?: "none" | "mark_closed" | "hide"
): Promise<{ ok?: boolean; error?: string }> {
  if (!VALID_REPORT_STATUSES.has(status)) return { error: "Invalid report status." };

  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  if (restaurantAction === "mark_closed") {
    await supabase
      .from("restaurants")
      .update({ status: "permanently_closed" })
      .eq("id", restaurantId);
    invalidateCatalogCache();
  } else if (restaurantAction === "hide") {
    await supabase
      .from("restaurants")
      .update({ is_approved: false })
      .eq("id", restaurantId);
    invalidateCatalogCache();
  }

  const { error } = await supabase
    .from("reports")
    .update({ status, resolved_by: user.id, updated_at: new Date().toISOString() })
    .eq("id", reportId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "report.update",
    "report",
    reportId,
    `Marked report for "${restaurantName}" as ${status}${
      restaurantAction && restaurantAction !== "none" ? ` (${restaurantAction})` : ""
    }`
  );

  revalidatePath("/admin");
  revalidatePath("/explore");
  return { ok: true };
}

export async function deleteReportAdmin(
  reportId: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase.from("reports").delete().eq("id", reportId);
  if (error) return { error: error.message };

  await logAudit(supabase, user.id, "report.delete", "report", reportId, "Deleted moderation report");
  revalidatePath("/admin");
  return { ok: true };
}

export async function updateUserRoleAdmin(
  targetUserId: string,
  targetLabel: string,
  nextRole: UserRole
): Promise<{ ok?: boolean; error?: string }> {
  if (nextRole !== "user" && nextRole !== "admin") return { error: "Invalid role." };

  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  if (targetUserId === user.id && nextRole !== "admin") {
    return { error: "You cannot remove your own admin access." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role: nextRole })
    .eq("id", targetUserId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "user.role",
    "profile",
    targetUserId,
    `Changed role for ${targetLabel} to ${nextRole}`
  );

  revalidatePath("/admin");
  return { ok: true };
}

export async function banUserAdmin(
  targetUserId: string,
  targetLabel: string,
  banned: boolean,
  reason?: string
): Promise<{ ok?: boolean; error?: string; warning?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  if (targetUserId === user.id) {
    return { error: "You cannot ban your own admin account." };
  }

  const cleanReason = reason?.trim().slice(0, 300) || null;
  let authWarning: string | undefined;

  // Enforce ban at Supabase Auth level when service role key is configured
  const adminClient = createAdminClient();
  if (adminClient) {
    const { error: authBanErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
      ban_duration: banned ? "876000h" : "none",
    });
    if (authBanErr) {
      authWarning = `Profile updated, but Auth ban failed: ${authBanErr.message}`;
    }
  } else {
    authWarning =
      "SUPABASE_SERVICE_ROLE_KEY is missing, so only the profile ban flag was updated.";
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      is_banned: banned,
      banned_at: banned ? new Date().toISOString() : null,
      ban_reason: banned ? cleanReason : null,
    })
    .eq("id", targetUserId);

  if (error) {
    return {
      error: error.message.includes("is_banned")
        ? "Please run supabase/migrations/009_user_bans_and_site_reports.sql first."
        : error.message,
    };
  }

  await logAudit(
    supabase,
    user.id,
    banned ? "user.ban" : "user.unban",
    "profile",
    targetUserId,
    `${banned ? "Banned" : "Unbanned"} @${targetLabel}${
      banned && cleanReason ? ` (${cleanReason})` : ""
    }`
  );

  revalidatePath("/admin");
  return { ok: true, warning: authWarning };
}

export async function deleteUserAdmin(
  targetUserId: string,
  targetLabel: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  if (targetUserId === user.id) {
    return { error: "You cannot delete your own admin account." };
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required in .env.local to permanently delete user accounts.",
    };
  }

  const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetUserId);
  if (deleteErr) {
    return { error: deleteErr.message };
  }

  await logAudit(
    supabase,
    user.id,
    "user.delete",
    "profile",
    targetUserId,
    `Deleted user account @${targetLabel}`
  );

  revalidatePath("/admin");
  return { ok: true };
}

export async function updateUsernameAdmin(
  targetUserId: string,
  oldUsername: string,
  newUsernameRaw: string
): Promise<{ ok?: boolean; username?: string; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const check = validateUsername(newUsernameRaw, { allowReserved: true });
  if (!check.ok) {
    return { error: check.error || "Invalid username." };
  }

  const nextUsername = check.username;
  if (nextUsername === oldUsername) {
    return { ok: true, username: nextUsername };
  }

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", nextUsername)
    .neq("id", targetUserId)
    .maybeSingle();

  if (existing) {
    return { error: `Username "@${nextUsername}" is already taken.` };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ username: nextUsername, updated_at: new Date().toISOString() })
    .eq("id", targetUserId);

  if (error) {
    return {
      error:
        error.code === "23505"
          ? `Username "@${nextUsername}" is already taken.`
          : error.message,
    };
  }

  await logAudit(
    supabase,
    user.id,
    "user.rename",
    "profile",
    targetUserId,
    `Renamed @${oldUsername} → @${nextUsername}`
  );

  revalidatePath("/admin");
  revalidatePath("/", "layout");
  return { ok: true, username: nextUsername };
}

export async function moderateDeleteReview(
  reviewId: string,
  slug: string,
  authorUsername: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "review.delete",
    "review",
    reviewId,
    `Removed review by @${authorUsername} on /restaurants/${slug}`
  );

  invalidateCatalogCache();
  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/admin");
  revalidatePath("/explore");
  return { ok: true };
}

export async function moderateDeleteReviewReply(
  replyId: string,
  slug: string,
  authorUsername: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase.from("review_replies").delete().eq("id", replyId);
  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "review_reply.delete",
    "review_reply",
    replyId,
    `Removed reply by @${authorUsername} on /restaurants/${slug}`
  );

  revalidatePath(`/restaurants/${slug}`);
  revalidatePath("/admin");
  return { ok: true };
}

const VALID_FEEDBACK_STATUSES = new Set(["open", "in_progress", "resolved", "dismissed"]);

export async function updateFeedbackStatusAdmin(
  feedbackId: string,
  status: string
): Promise<{ ok?: boolean; error?: string }> {
  if (!VALID_FEEDBACK_STATUSES.has(status)) return { error: "Invalid feedback status." };

  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase
    .from("site_feedback")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", feedbackId);

  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "feedback.update",
    "site_feedback",
    feedbackId,
    `Marked site feedback as ${status.replace("_", " ")}`
  );

  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteFeedbackAdmin(
  feedbackId: string
): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const { error } = await supabase.from("site_feedback").delete().eq("id", feedbackId);
  if (error) return { error: error.message };

  await logAudit(
    supabase,
    user.id,
    "feedback.delete",
    "site_feedback",
    feedbackId,
    "Deleted site feedback report"
  );

  revalidatePath("/admin");
  return { ok: true };
}

export async function sendTestNotificationAdmin(): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError } = await requireAdmin();
  if (authError) return { error: authError };

  const result = await notifyAdmin({
    title: "ComePR Test Alert",
    body: "Phone notifications are working! You'll get alerts for new bug reports, feature requests, restaurant reports, and pending submissions.",
    priority: "default",
    tags: ["white_check_mark"],
    clickUrl: `${getSiteUrl()}/admin`,
  });

  if (!result.ok) {
    return { error: result.error || "Failed to send test alert." };
  }
  return { ok: true };
}

const siteSettingsSchema = z.object({
  theme_preset: z.string().trim().min(1).max(40),
  custom_brand_hex: z.string().trim(),
  custom_visited_hex: z.string().trim(),
  announcement_enabled: z.boolean(),
  announcement_text: z.string().trim().max(240).nullable(),
  announcement_link: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .refine(
      (v) =>
        v === null ||
        v === "" ||
        v.startsWith("/") ||
        v.startsWith("https://") ||
        v.startsWith("http://"),
      { message: "Banner link must start with /, https://, or http://" }
    ),
  community_ratings_enabled: z.boolean(),
  auto_approve_submissions: z.boolean(),
});

export async function updateSiteSettingsAdmin(input: {
  theme_preset: string;
  custom_brand_hex: string;
  custom_visited_hex: string;
  announcement_enabled: boolean;
  announcement_text: string;
  announcement_link: string;
  community_ratings_enabled: boolean;
  auto_approve_submissions: boolean;
}): Promise<{ ok?: boolean; error?: string }> {
  const { error: authError, supabase, user } = await requireAdmin();
  if (authError || !supabase || !user) return { error: authError || "Unauthorized" };

  const parsed = siteSettingsSchema.safeParse({
    ...input,
    announcement_text: input.announcement_text.trim() || null,
    announcement_link: input.announcement_link.trim() || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid settings values." };
  }

  const brandHex = normalizeHex(parsed.data.custom_brand_hex, "#f25a19");
  const visitedHex = normalizeHex(parsed.data.custom_visited_hex, "#10b981");

  const { error } = await supabase.from("site_settings").upsert(
    {
      id: 1,
      theme_preset: parsed.data.theme_preset,
      custom_brand_hex: brandHex,
      custom_visited_hex: visitedHex,
      announcement_enabled: parsed.data.announcement_enabled,
      announcement_text: parsed.data.announcement_text,
      announcement_link: parsed.data.announcement_link,
      community_ratings_enabled: parsed.data.community_ratings_enabled,
      auto_approve_submissions: parsed.data.auto_approve_submissions,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" }
  );

  if (error) {
    return {
      error: error.message.includes("site_settings")
        ? "Please run supabase/migrations/008_site_settings_and_moderation.sql first to save site settings."
        : error.message,
    };
  }

  await logAudit(
    supabase,
    user.id,
    "settings.update",
    "site_settings",
    "1",
    `Updated site theme to "${parsed.data.theme_preset}" (banner: ${
      parsed.data.announcement_enabled ? "on" : "off"
    }, community ratings: ${parsed.data.community_ratings_enabled ? "on" : "paused"})`
  );

  invalidateSiteSettingsCache();
  revalidatePath("/", "layout");
  revalidatePath("/admin");
  return { ok: true };
}
