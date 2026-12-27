import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from "@/lib/site-settings";
import { getAdminNotifyProvider, isAdminNotifyConfigured } from "@/lib/notifications";
import {
  AdminDashboardClient,
  type AdminAuditRow,
  type AdminFeedbackRow,
  type AdminPendingRestaurant,
  type AdminReportRow,
  type AdminRestaurantRow,
  type AdminUserRow,
} from "@/components/admin/AdminDashboardClient";
import type { RestaurantStatus, UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") redirect("/");

  // Load core metrics & moderation data in parallel
  const [
    { count: totalRestaurants },
    { count: totalUsers },
    { count: totalVisits },
    { count: pausedReviewsCount },
    { data: pendingRaw, error: pendingError },
    { data: restaurantsRaw },
    { data: reportsRaw },
    { data: usersRaw },
    usersBanResult,
    feedbackResult,
    settingsResult,
    auditResult,
  ] = await Promise.all([
    supabase.from("restaurants").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("visits").select("id", { count: "exact", head: true }),
    supabase.from("reviews").select("id", { count: "exact", head: true }),
    supabase
      .from("restaurants")
      .select(
        "id, name, slug, address, description, primary_cuisine, google_rating, google_review_count, main_photo_url, is_local_business, created_at, municipality:municipalities(name), creator:profiles!created_by(username, full_name)"
      )
      .eq("is_approved", false)
      .order("created_at", { ascending: false }),
    supabase
      .from("restaurants")
      .select(
        "id, name, slug, primary_cuisine, status, is_approved, is_local_business, google_rating, created_at, municipality:municipalities(name)"
      )
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("reports")
      .select(
        "id, restaurant_id, reason, details, status, created_at, restaurant:restaurants(name, slug), reporter:profiles!reports_reported_by_fkey(username, full_name)"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("profiles")
      .select("id, username, full_name, email, role, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("profiles")
      .select("id, is_banned, ban_reason")
      .limit(200),
    supabase
      .from("site_feedback")
      .select(
        "id, category, message, page_url, contact_email, status, created_at, user:profiles(username, full_name)"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("site_settings")
      .select(
        "theme_preset, custom_brand_hex, custom_visited_hex, announcement_enabled, announcement_text, announcement_link, community_ratings_enabled, auto_approve_submissions, updated_at"
      )
      .eq("id", 1)
      .maybeSingle(),
    supabase
      .from("admin_audit_logs")
      .select("id, action, summary, created_at, actor:profiles(username, full_name)")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const migrationReady = !settingsResult.error && !auditResult.error;
  const migration009Ready = !usersBanResult.error && !feedbackResult.error;
  if (pendingError) {
    console.error("Failed to load pending restaurants:", pendingError);
  }

  const banInfoById = new Map<string, { is_banned: boolean; ban_reason: string | null }>();
  if (!usersBanResult.error && usersBanResult.data) {
    for (const row of usersBanResult.data) {
      banInfoById.set(row.id, {
        is_banned: Boolean(row.is_banned),
        ban_reason: row.ban_reason ?? null,
      });
    }
  }

  const initialSettings: SiteSettings = settingsResult.data
    ? {
        theme_preset: settingsResult.data.theme_preset || "classic",
        custom_brand_hex: settingsResult.data.custom_brand_hex || "#f25a19",
        custom_visited_hex: settingsResult.data.custom_visited_hex || "#10b981",
        announcement_enabled: Boolean(settingsResult.data.announcement_enabled),
        announcement_text: settingsResult.data.announcement_text ?? null,
        announcement_link: settingsResult.data.announcement_link ?? null,
        community_ratings_enabled: Boolean(settingsResult.data.community_ratings_enabled),
        auto_approve_submissions: Boolean(settingsResult.data.auto_approve_submissions),
        updated_at: settingsResult.data.updated_at ?? null,
      }
    : DEFAULT_SITE_SETTINGS;

  const pending: AdminPendingRestaurant[] = (pendingRaw ?? []).map((r) => {
    const muni = r.municipality as unknown as { name?: string } | null;
    const creator = r.creator as unknown as { username?: string; full_name?: string | null } | null;
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      address: r.address,
      description: r.description,
      primary_cuisine: r.primary_cuisine,
      google_rating: r.google_rating,
      google_review_count: r.google_review_count,
      main_photo_url: r.main_photo_url,
      is_local_business: Boolean(r.is_local_business),
      created_at: r.created_at,
      municipality_name: muni?.name ?? "Puerto Rico",
      submitter_label: creator?.full_name || (creator?.username ? `@${creator.username}` : "Unknown"),
    };
  });

  const restaurants: AdminRestaurantRow[] = (restaurantsRaw ?? []).map((r) => {
    const muni = r.municipality as unknown as { name?: string } | null;
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      municipality_name: muni?.name ?? "Puerto Rico",
      primary_cuisine: r.primary_cuisine,
      status: (r.status as RestaurantStatus) || "open",
      is_approved: Boolean(r.is_approved),
      is_local_business: Boolean(r.is_local_business),
      google_rating: r.google_rating,
      created_at: r.created_at,
    };
  });

  const reports: AdminReportRow[] = (reportsRaw ?? []).map((rep) => {
    const rest = rep.restaurant as unknown as { name?: string; slug?: string } | null;
    const reporter = rep.reporter as unknown as {
      username?: string;
      full_name?: string | null;
    } | null;
    return {
      id: rep.id,
      restaurant_id: rep.restaurant_id,
      restaurant_name: rest?.name ?? "Deleted Restaurant",
      restaurant_slug: rest?.slug ?? "",
      reason: rep.reason,
      details: rep.details,
      status: rep.status,
      reporter_label:
        reporter?.full_name || (reporter?.username ? `@${reporter.username}` : "Anonymous"),
      created_at: rep.created_at,
    };
  });

  const users: AdminUserRow[] = (usersRaw ?? []).map((u) => {
    const ban = banInfoById.get(u.id);
    return {
      id: u.id,
      username: u.username,
      full_name: u.full_name,
      email: u.email,
      role: (u.role as UserRole) || "user",
      is_banned: ban?.is_banned ?? false,
      ban_reason: ban?.ban_reason ?? null,
      created_at: u.created_at,
    };
  });

  const feedback: AdminFeedbackRow[] = (feedbackResult.data ?? []).map((f) => {
    const submitter = f.user as unknown as {
      username?: string;
      full_name?: string | null;
    } | null;
    return {
      id: f.id,
      category: f.category,
      message: f.message,
      page_url: f.page_url,
      contact_email: f.contact_email,
      status: f.status,
      sender_label:
        submitter?.full_name ||
        (submitter?.username ? `@${submitter.username}` : f.contact_email || "Anonymous"),
      created_at: f.created_at,
    };
  });

  const auditLogs: AdminAuditRow[] = (auditResult.data ?? []).map((log) => {
    const actor = log.actor as unknown as {
      username?: string;
      full_name?: string | null;
    } | null;
    return {
      id: log.id,
      actor_label: actor?.full_name || (actor?.username ? `@${actor.username}` : "Admin"),
      action: log.action,
      summary: log.summary,
      created_at: log.created_at,
    };
  });

  return (
    <AdminDashboardClient
      currentUserId={user.id}
      migrationReady={migrationReady}
      migration009Ready={migration009Ready}
      notifyConfigured={isAdminNotifyConfigured()}
      notifyProvider={getAdminNotifyProvider()}
      stats={{
        totalRestaurants: totalRestaurants ?? 0,
        pendingCount: pending.length,
        openReportsCount:
          reports.filter((r) => r.status === "open").length +
          feedback.filter((f) => f.status === "open").length,
        totalUsers: totalUsers ?? 0,
        totalVisits: totalVisits ?? 0,
        pausedReviewsCount: pausedReviewsCount ?? 0,
      }}
      pending={pending}
      restaurants={restaurants}
      reports={reports}
      feedback={feedback}
      users={users}
      auditLogs={auditLogs}
      initialSettings={initialSettings}
    />
  );
}
