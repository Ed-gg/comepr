"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  Clock,
  Flag,
  UtensilsCrossed,
  Users,
  Palette,
  ScrollText,
  Check,
  X,
  Trash2,
  MapPin,
  Search,
  ExternalLink,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  EyeOff,
  Eye,
  Star,
  Ban,
  Bell,
  Bug,
  UserX,
  UserCheck,
  PenLine,
} from "lucide-react";
import {
  approveRestaurantAdmin,
  unapproveRestaurantAdmin,
  rejectRestaurantAdmin,
  updateRestaurantStatusAdmin,
  toggleLocalBusinessAdmin,
  updateReportStatusAdmin,
  deleteReportAdmin,
  updateFeedbackStatusAdmin,
  deleteFeedbackAdmin,
  updateUserRoleAdmin,
  updateUsernameAdmin,
  banUserAdmin,
  deleteUserAdmin,
  sendTestNotificationAdmin,
  updateSiteSettingsAdmin,
} from "@/app/actions/admin";
import { THEME_PRESETS, resolveThemeColors } from "@/lib/theme-presets";
import { AdminBadge } from "@/components/profile/AdminBadge";
import type { SiteSettings } from "@/lib/site-settings";
import type { RestaurantStatus, UserRole } from "@/types/database";

export interface AdminPendingRestaurant {
  id: string;
  name: string;
  slug: string;
  address: string;
  description: string | null;
  primary_cuisine: string | null;
  google_rating: number | null;
  google_review_count: number | null;
  main_photo_url: string | null;
  is_local_business: boolean;
  created_at: string;
  municipality_name: string;
  submitter_label: string;
}

export interface AdminRestaurantRow {
  id: string;
  name: string;
  slug: string;
  municipality_name: string;
  primary_cuisine: string | null;
  status: RestaurantStatus;
  is_approved: boolean;
  is_local_business: boolean;
  google_rating: number | null;
  created_at: string;
}

export interface AdminReportRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  reason: string;
  details: string | null;
  status: string;
  reporter_label: string;
  created_at: string;
}

export interface AdminUserRow {
  id: string;
  username: string;
  full_name: string | null;
  email: string | null;
  role: UserRole;
  is_banned: boolean;
  ban_reason: string | null;
  created_at: string;
}

export interface AdminFeedbackRow {
  id: string;
  category: string;
  message: string;
  page_url: string | null;
  contact_email: string | null;
  status: string;
  sender_label: string;
  created_at: string;
}

export interface AdminAuditRow {
  id: string;
  actor_label: string;
  action: string;
  summary: string;
  created_at: string;
}

interface AdminDashboardClientProps {
  currentUserId: string;
  migrationReady: boolean;
  migration009Ready: boolean;
  notifyConfigured: boolean;
  notifyProvider: "discord-bot" | "ntfy" | "discord" | "slack" | "webhook" | null;
  stats: {
    totalRestaurants: number;
    pendingCount: number;
    openReportsCount: number;
    totalUsers: number;
    totalVisits: number;
    pausedReviewsCount: number;
  };
  pending: AdminPendingRestaurant[];
  restaurants: AdminRestaurantRow[];
  reports: AdminReportRow[];
  feedback: AdminFeedbackRow[];
  users: AdminUserRow[];
  auditLogs: AdminAuditRow[];
  initialSettings: SiteSettings;
}

type TabId =
  | "overview"
  | "pending"
  | "reports"
  | "restaurants"
  | "users"
  | "themes"
  | "audit";

const REASON_LABELS: Record<string, string> = {
  closed: "Permanently Closed",
  duplicate: "Duplicate",
  wrong_info: "Incorrect Info",
  inappropriate: "Inappropriate",
  other: "Other",
};

const REPORT_STATUS_STYLE: Record<string, string> = {
  open: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  reviewed: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  resolved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  dismissed: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  bug: "Bug",
  feature_request: "Feature Request",
  wrong_data: "Wrong Info",
  other: "Other",
};

export function AdminDashboardClient({
  currentUserId,
  migrationReady,
  migration009Ready,
  notifyConfigured,
  notifyProvider,
  stats,
  pending: initialPending,
  restaurants: initialRestaurants,
  reports: initialReports,
  feedback: initialFeedback,
  users: initialUsers,
  auditLogs,
  initialSettings,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [pendingList, setPendingList] = useState(initialPending);
  const [restaurantList, setRestaurantList] = useState(initialRestaurants);
  const [reportList, setReportList] = useState(initialReports);
  const [feedbackList, setFeedbackList] = useState(initialFeedback);
  const [userList, setUserList] = useState(initialUsers);
  const [reportsSection, setReportsSection] = useState<"restaurants" | "feedback">("restaurants");
  const [banTarget, setBanTarget] = useState<AdminUserRow | null>(null);
  const [banReasonInput, setBanReasonInput] = useState("");
  const [renameTarget, setRenameTarget] = useState<AdminUserRow | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [testingNotify, setTestingNotify] = useState(false);

  const [restaurantQuery, setRestaurantQuery] = useState("");
  const [restaurantFilter, setRestaurantFilter] = useState<"all" | "pending" | "closed">("all");
  const [reportFilter, setReportFilter] = useState<"all" | "open" | "reviewed" | "resolved" | "dismissed">("open");
  const [userQuery, setUserQuery] = useState("");

  // Theme & Settings form state
  const [themePreset, setThemePreset] = useState(initialSettings.theme_preset || "classic");
  const [customBrandHex, setCustomBrandHex] = useState(
    initialSettings.custom_brand_hex || "#f25a19"
  );
  const [customVisitedHex, setCustomVisitedHex] = useState(
    initialSettings.custom_visited_hex || "#10b981"
  );
  const [announcementEnabled, setAnnouncementEnabled] = useState(
    initialSettings.announcement_enabled
  );
  const [announcementText, setAnnouncementText] = useState(
    initialSettings.announcement_text || ""
  );
  const [announcementLink, setAnnouncementLink] = useState(
    initialSettings.announcement_link || ""
  );
  const [communityRatingsEnabled, setCommunityRatingsEnabled] = useState(
    initialSettings.community_ratings_enabled
  );
  const [autoApproveSubmissions, setAutoApproveSubmissions] = useState(
    initialSettings.auto_approve_submissions
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const previewColors = resolveThemeColors(themePreset, customBrandHex, customVisitedHex);

  function notify(type: "success" | "error", text: string) {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }

  const filteredRestaurants = useMemo(() => {
    const q = restaurantQuery.trim().toLowerCase();
    return restaurantList.filter((r) => {
      if (restaurantFilter === "pending" && r.is_approved) return false;
      if (
        restaurantFilter === "closed" &&
        r.status !== "permanently_closed" &&
        r.status !== "temporarily_closed"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.municipality_name.toLowerCase().includes(q) ||
        (r.primary_cuisine ?? "").toLowerCase().includes(q)
      );
    });
  }, [restaurantList, restaurantQuery, restaurantFilter]);

  const filteredReports = useMemo(() => {
    if (reportFilter === "all") return reportList;
    return reportList.filter((r) => r.status === reportFilter);
  }, [reportList, reportFilter]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return userList;
    return userList.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        (u.full_name ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q)
    );
  }, [userList, userQuery]);

  const tabs: { id: TabId; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "pending", label: "Pending Queue", icon: Clock, badge: pendingList.length },
    {
      id: "reports",
      label: "Reports & Bugs",
      icon: Flag,
      badge:
        reportList.filter((r) => r.status === "open").length +
        feedbackList.filter((f) => f.status === "open").length,
    },
    { id: "restaurants", label: "Restaurants", icon: UtensilsCrossed },
    { id: "users", label: "Users", icon: Users },
    { id: "themes", label: "Themes & Colors", icon: Palette },
    { id: "audit", label: "Audit Log", icon: ScrollText },
  ];

  async function handleApprove(r: AdminPendingRestaurant) {
    setBusyId(r.id);
    const res = await approveRestaurantAdmin(r.id, r.name);
    setBusyId(null);
    if (res.error) return notify("error", res.error);
    setPendingList((prev) => prev.filter((item) => item.id !== r.id));
    setRestaurantList((prev) =>
      prev.map((item) => (item.id === r.id ? { ...item, is_approved: true } : item))
    );
    notify("success", `Approved "${r.name}".`);
    router.refresh();
  }

  async function handleReject(id: string, name: string) {
    if (!confirm(`Permanently delete "${name}"?`)) return;
    setBusyId(id);
    const res = await rejectRestaurantAdmin(id, name);
    setBusyId(null);
    if (res.error) return notify("error", res.error);
    setPendingList((prev) => prev.filter((item) => item.id !== id));
    setRestaurantList((prev) => prev.filter((item) => item.id !== id));
    notify("success", `Deleted "${name}".`);
    router.refresh();
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    const res = await updateSiteSettingsAdmin({
      theme_preset: themePreset,
      custom_brand_hex: customBrandHex,
      custom_visited_hex: customVisitedHex,
      announcement_enabled: announcementEnabled,
      announcement_text: announcementText,
      announcement_link: announcementLink,
      community_ratings_enabled: communityRatingsEnabled,
      auto_approve_submissions: autoApproveSubmissions,
    });
    setSavingSettings(false);
    if (res.error) return notify("error", res.error);
    notify("success", "Site theme & settings saved!");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold flex items-center gap-2.5">
            <ShieldCheck className="h-8 w-8 text-brand-500" />
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Moderate submissions &amp; reports, manage users, and customize ComePR&apos;s seasonal themes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/add"
            className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 transition-colors"
          >
            + Add Restaurant
          </Link>
        </div>
      </div>

      {/* Migration Notice */}
      {(!migrationReady || !migration009Ready) && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Database migrations needed for full admin features</p>
            <ul className="mt-1 space-y-0.5 text-xs opacity-90 list-disc list-inside">
              {!migrationReady && (
                <li>
                  Run{" "}
                  <code className="rounded bg-amber-200/70 px-1 py-0.5 font-mono dark:bg-amber-900/60">
                    supabase/migrations/008_site_settings_and_moderation.sql
                  </code>{" "}
                  for Themes, Banners &amp; Audit Log.
                </li>
              )}
              {!migration009Ready && (
                <li>
                  Run{" "}
                  <code className="rounded bg-amber-200/70 px-1 py-0.5 font-mono dark:bg-amber-900/60">
                    supabase/migrations/009_user_bans_and_site_reports.sql
                  </code>{" "}
                  for User Bans &amp; Site Bug/Feature Reports.
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-sm ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900"
              : "bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-900"
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {toast.text}
          </span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tab Bar */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-brand-500 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                    active
                      ? "bg-white/25 text-white"
                      : "bg-red-500 text-white"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {[
              { label: "Total Restaurants", value: stats.totalRestaurants, accent: "text-brand-500" },
              {
                label: "Pending Approval",
                value: pendingList.length,
                accent: pendingList.length > 0 ? "text-amber-500" : "text-slate-400",
              },
              {
                label: "Open Reports",
                value: reportList.filter((r) => r.status === "open").length,
                accent:
                  reportList.filter((r) => r.status === "open").length > 0
                    ? "text-red-500"
                    : "text-slate-400",
              },
              { label: "Registered Users", value: stats.totalUsers, accent: "text-sky-500" },
              { label: "Total Visits Logged", value: stats.totalVisits, accent: "text-visited-500" },
              {
                label: "Community Reviews (Paused)",
                value: stats.pausedReviewsCount,
                accent: "text-slate-400",
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                <p className={`mt-2 text-3xl font-extrabold ${card.accent}`}>{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Active Theme Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg flex items-center gap-2">
                  <Palette className="h-5 w-5 text-brand-500" /> Active Site Theme
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("themes")}
                  className="text-xs font-semibold text-brand-500 hover:underline"
                >
                  Customize
                </button>
              </div>
              <div className="mt-4 flex items-center gap-4">
                <div className="flex -space-x-2">
                  <span
                    className="h-10 w-10 rounded-full border-2 border-white shadow dark:border-slate-900"
                    style={{ backgroundColor: previewColors.brandHex }}
                  />
                  <span
                    className="h-10 w-10 rounded-full border-2 border-white shadow dark:border-slate-900"
                    style={{ backgroundColor: previewColors.visitedHex }}
                  />
                </div>
                <div>
                  <p className="font-semibold capitalize">
                    {THEME_PRESETS.find((p) => p.id === themePreset)?.name ?? "Custom Palette"}
                  </p>
                  <p className="text-xs text-slate-500">
                    Community ratings: {communityRatingsEnabled ? "Enabled" : "Paused"} • Banner:{" "}
                    {announcementEnabled ? "Active" : "Off"}
                  </p>
                </div>
              </div>
            </div>

            {/* Recent Audit Activity */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg flex items-center gap-2">
                  <ScrollText className="h-5 w-5 text-brand-500" /> Recent Activity
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("audit")}
                  className="text-xs font-semibold text-brand-500 hover:underline"
                >
                  View log
                </button>
              </div>
              {auditLogs.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No moderation actions logged yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5 text-sm">
                  {auditLogs.slice(0, 5).map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-0 last:pb-0 dark:border-slate-800"
                    >
                      <span className="text-slate-700 dark:text-slate-300">{entry.summary}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {new Date(entry.created_at).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PENDING QUEUE */}
      {activeTab === "pending" && (
        <div className="space-y-4">
          {pendingList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <p className="mt-3 font-semibold">All caught up!</p>
              <p className="mt-1 text-sm text-slate-500">No pending restaurant submissions.</p>
            </div>
          ) : (
            pendingList.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="h-24 w-full sm:w-36 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                  {r.main_photo_url ? (
                    <img
                      src={r.main_photo_url}
                      alt={r.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                      <UtensilsCrossed className="h-7 w-7" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold">{r.name}</h2>
                    {r.primary_cuisine && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-slate-800">
                        {r.primary_cuisine}
                      </span>
                    )}
                    {r.google_rating !== null && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {r.google_rating}
                        {r.google_review_count ? ` (${r.google_review_count})` : ""}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-brand-500" />
                    {r.municipality_name} • {r.address}
                  </p>
                  {r.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                      {r.description}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-slate-400">
                    Submitted by {r.submitter_label} •{" "}
                    {new Date(r.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/restaurants/${r.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Preview
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handleApprove(r)}
                    className="inline-flex items-center gap-1 rounded-lg bg-visited-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-visited-600 disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => handleReject(r.id, r.name)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3.5 py-2 text-xs font-semibold text-red-500 hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:hover:bg-red-950/40"
                  >
                    <X className="h-4 w-4" /> Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* REPORTS & SITE BUGS / FEEDBACK */}
      {activeTab === "reports" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setReportsSection("restaurants")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  reportsSection === "restaurants"
                    ? "bg-brand-500 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                Restaurant Reports ({reportList.filter((r) => r.status === "open").length})
              </button>
              <button
                type="button"
                onClick={() => setReportsSection("feedback")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  reportsSection === "feedback"
                    ? "bg-brand-500 text-white"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Bug className="h-3.5 w-3.5" />
                Site Bugs &amp; Requests ({feedbackList.filter((f) => f.status === "open").length})
              </button>
            </div>
          </div>

          {reportsSection === "feedback" ? (
            feedbackList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
                <Bug className="mx-auto h-9 w-9 text-slate-400" />
                <p className="mt-3 font-semibold">No site bug reports or feature requests yet.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Submissions from the &ldquo;Report issues&rdquo; link in the footer and mobile menu appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {feedbackList.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                            {FEEDBACK_CATEGORY_LABELS[fb.category] ?? fb.category}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              REPORT_STATUS_STYLE[fb.status] ?? REPORT_STATUS_STYLE.reviewed
                            }`}
                          >
                            {fb.status.replace("_", " ")}
                          </span>
                          {fb.page_url && (
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800">
                              {fb.page_url}
                            </code>
                          )}
                        </div>
                        <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {fb.message}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          From {fb.sender_label}
                          {fb.contact_email ? ` (${fb.contact_email})` : ""} •{" "}
                          {new Date(fb.created_at).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {fb.status !== "resolved" && (
                          <button
                            type="button"
                            disabled={busyId === fb.id}
                            onClick={async () => {
                              setBusyId(fb.id);
                              const res = await updateFeedbackStatusAdmin(fb.id, "resolved");
                              setBusyId(null);
                              if (res.error) return notify("error", res.error);
                              setFeedbackList((prev) =>
                                prev.map((x) =>
                                  x.id === fb.id ? { ...x, status: "resolved" } : x
                                )
                              );
                              notify("success", "Marked resolved.");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" /> Resolve
                          </button>
                        )}
                        {fb.status !== "dismissed" && (
                          <button
                            type="button"
                            disabled={busyId === fb.id}
                            onClick={async () => {
                              setBusyId(fb.id);
                              const res = await updateFeedbackStatusAdmin(fb.id, "dismissed");
                              setBusyId(null);
                              if (res.error) return notify("error", res.error);
                              setFeedbackList((prev) =>
                                prev.map((x) =>
                                  x.id === fb.id ? { ...x, status: "dismissed" } : x
                                )
                              );
                              notify("success", "Dismissed.");
                            }}
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            Dismiss
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === fb.id}
                          title="Delete feedback"
                          onClick={async () => {
                            setBusyId(fb.id);
                            const res = await deleteFeedbackAdmin(fb.id);
                            setBusyId(null);
                            if (res.error) return notify("error", res.error);
                            setFeedbackList((prev) => prev.filter((x) => x.id !== fb.id));
                            notify("success", "Deleted.");
                          }}
                          className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <>
          <div className="flex flex-wrap gap-2">
            {(["open", "reviewed", "resolved", "dismissed", "all"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setReportFilter(status)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  reportFilter === status
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
              <Flag className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-3 font-semibold">No {reportFilter === "all" ? "" : reportFilter} reports.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/restaurants/${rep.restaurant_slug}`}
                          target="_blank"
                          className="font-bold text-base hover:text-brand-500 inline-flex items-center gap-1"
                        >
                          {rep.restaurant_name} <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          {REASON_LABELS[rep.reason] ?? rep.reason}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            REPORT_STATUS_STYLE[rep.status] ?? REPORT_STATUS_STYLE.dismissed
                          }`}
                        >
                          {rep.status}
                        </span>
                      </div>
                      {rep.details && (
                        <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                          {rep.details}
                        </p>
                      )}
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Reported by {rep.reporter_label} •{" "}
                        {new Date(rep.created_at).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {rep.status !== "resolved" && (
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={async () => {
                            setBusyId(rep.id);
                            const res = await updateReportStatusAdmin(
                              rep.id,
                              "resolved",
                              rep.restaurant_id,
                              rep.restaurant_name
                            );
                            setBusyId(null);
                            if (res.error) return notify("error", res.error);
                            setReportList((prev) =>
                              prev.map((x) => (x.id === rep.id ? { ...x, status: "resolved" } : x))
                            );
                            notify("success", "Report marked resolved.");
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Resolve
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        onClick={async () => {
                          setBusyId(rep.id);
                          const res = await updateReportStatusAdmin(
                            rep.id,
                            "resolved",
                            rep.restaurant_id,
                            rep.restaurant_name,
                            "mark_closed"
                          );
                          setBusyId(null);
                          if (res.error) return notify("error", res.error);
                          setReportList((prev) =>
                            prev.map((x) => (x.id === rep.id ? { ...x, status: "resolved" } : x))
                          );
                          setRestaurantList((prev) =>
                            prev.map((r) =>
                              r.id === rep.restaurant_id
                                ? { ...r, status: "permanently_closed" }
                                : r
                            )
                          );
                          notify("success", `Marked "${rep.restaurant_name}" permanently closed.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                      >
                        <Ban className="h-3.5 w-3.5" /> Mark Closed
                      </button>

                      {rep.status !== "dismissed" && (
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={async () => {
                            setBusyId(rep.id);
                            const res = await updateReportStatusAdmin(
                              rep.id,
                              "dismissed",
                              rep.restaurant_id,
                              rep.restaurant_name
                            );
                            setBusyId(null);
                            if (res.error) return notify("error", res.error);
                            setReportList((prev) =>
                              prev.map((x) => (x.id === rep.id ? { ...x, status: "dismissed" } : x))
                            );
                            notify("success", "Report dismissed.");
                          }}
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Dismiss
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busyId === rep.id}
                        title="Delete report"
                        onClick={async () => {
                          setBusyId(rep.id);
                          const res = await deleteReportAdmin(rep.id);
                          setBusyId(null);
                          if (res.error) return notify("error", res.error);
                          setReportList((prev) => prev.filter((x) => x.id !== rep.id));
                          notify("success", "Report deleted.");
                        }}
                        className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
            </>
          )}
        </div>
      )}

      {/* RESTAURANTS DIRECTORY */}
      {activeTab === "restaurants" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={restaurantQuery}
                onChange={(e) => setRestaurantQuery(e.target.value)}
                placeholder="Search recent restaurants by name, town, or cuisine..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="flex gap-2">
              {(["all", "pending", "closed"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setRestaurantFilter(f)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                    restaurantFilter === f
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3">Restaurant</th>
                  <th className="px-4 py-3">Municipality</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Local PR</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRestaurants.slice(0, 100).map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <Link
                        href={`/restaurants/${r.slug}`}
                        target="_blank"
                        className="font-semibold hover:text-brand-500"
                      >
                        {r.name}
                      </Link>
                      {!r.is_approved && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          Hidden / Pending
                        </span>
                      )}
                      {r.primary_cuisine && (
                        <p className="text-xs text-slate-500">{r.primary_cuisine}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {r.municipality_name}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={r.status}
                        disabled={busyId === r.id}
                        onChange={async (e) => {
                          const next = e.target.value as RestaurantStatus;
                          setBusyId(r.id);
                          const res = await updateRestaurantStatusAdmin(r.id, r.name, next);
                          setBusyId(null);
                          if (res.error) return notify("error", res.error);
                          setRestaurantList((prev) =>
                            prev.map((x) => (x.id === r.id ? { ...x, status: next } : x))
                          );
                          notify("success", `Updated status for "${r.name}".`);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="open">Open</option>
                        <option value="temporarily_closed">Temp Closed</option>
                        <option value="permanently_closed">Perm Closed</option>
                        <option value="unverified">Unverified</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={async () => {
                          const next = !r.is_local_business;
                          setBusyId(r.id);
                          const res = await toggleLocalBusinessAdmin(r.id, r.name, next);
                          setBusyId(null);
                          if (res.error) return notify("error", res.error);
                          setRestaurantList((prev) =>
                            prev.map((x) =>
                              x.id === r.id ? { ...x, is_local_business: next } : x
                            )
                          );
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          r.is_local_business
                            ? "bg-brand-500/15 text-brand-600 dark:text-brand-300"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800"
                        }`}
                      >
                        {r.is_local_business ? "Local PR" : "Standard"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          title={r.is_approved ? "Hide / move to pending" : "Approve & publish"}
                          onClick={async () => {
                            setBusyId(r.id);
                            const res = r.is_approved
                              ? await unapproveRestaurantAdmin(r.id, r.name)
                              : await approveRestaurantAdmin(r.id, r.name);
                            setBusyId(null);
                            if (res.error) return notify("error", res.error);
                            setRestaurantList((prev) =>
                              prev.map((x) =>
                                x.id === r.id ? { ...x, is_approved: !r.is_approved } : x
                              )
                            );
                            notify(
                              "success",
                              r.is_approved
                                ? `Moved "${r.name}" to pending.`
                                : `Published "${r.name}".`
                            );
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {r.is_approved ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4 text-emerald-500" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          title="Delete restaurant"
                          onClick={() => handleReject(r.id, r.name)}
                          className="rounded-lg border border-red-200 p-1.5 text-red-500 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredRestaurants.length > 100 && (
              <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800">
                Showing first 100 of {filteredRestaurants.length} matches. Narrow your search to see specific places.
              </p>
            )}
          </div>
        </div>
      )}

      {/* USERS */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Search users by name, username, or email..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <Link
                          href={`/users/${encodeURIComponent(u.username)}`}
                          className="group block"
                        >
                          <p className="flex items-center gap-1 font-semibold group-hover:text-brand-500">
                            <span>{u.full_name || u.username}</span>
                            {u.role === "admin" && <AdminBadge />}
                          </p>
                          <p className="text-xs text-slate-500 group-hover:text-brand-500">
                            @{u.username}
                          </p>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{u.email || "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              u.role === "admin"
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {u.role}
                          </span>
                          {u.is_banned && (
                            <span
                              title={u.ban_reason || "Banned"}
                              className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-red-700 dark:bg-red-950/60 dark:text-red-300"
                            >
                              Banned
                            </span>
                          )}
                        </div>
                        {u.is_banned && u.ban_reason && (
                          <p className="mt-0.5 text-[11px] text-red-500 line-clamp-1">
                            {u.ban_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            title={`Edit username for @${u.username}`}
                            onClick={() => {
                              setRenameError(null);
                              setRenameInput(u.username);
                              setRenameTarget(u);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                          >
                            <PenLine className="h-3.5 w-3.5" /> Rename
                          </button>

                          {isSelf ? (
                            <span className="text-xs text-slate-400 px-1">You</span>
                          ) : (
                            <>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={async () => {
                                const nextRole: UserRole = u.role === "admin" ? "user" : "admin";
                                setBusyId(u.id);
                                const res = await updateUserRoleAdmin(
                                  u.id,
                                  u.username,
                                  nextRole
                                );
                                setBusyId(null);
                                if (res.error) return notify("error", res.error);
                                setUserList((prev) =>
                                  prev.map((x) =>
                                    x.id === u.id ? { ...x, role: nextRole } : x
                                  )
                                );
                                notify(
                                  "success",
                                  `Updated @${u.username} to ${nextRole}.`
                                );
                              }}
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {u.role === "admin" ? "Demote" : "Make Admin"}
                            </button>

                            {u.is_banned ? (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={async () => {
                                  setBusyId(u.id);
                                  const res = await banUserAdmin(u.id, u.username, false);
                                  setBusyId(null);
                                  if (res.error) return notify("error", res.error);
                                  setUserList((prev) =>
                                    prev.map((x) =>
                                      x.id === u.id
                                        ? { ...x, is_banned: false, ban_reason: null }
                                        : x
                                    )
                                  );
                                  notify("success", `Unbanned @${u.username}.`);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                              >
                                <UserCheck className="h-3.5 w-3.5" /> Unban
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => {
                                  setBanReasonInput("");
                                  setBanTarget(u);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/40"
                              >
                                <UserX className="h-3.5 w-3.5" /> Ban
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyId === u.id}
                              title={`Delete @${u.username}`}
                              onClick={async () => {
                                if (
                                  !confirm(
                                    `Permanently delete @${u.username}? This removes their account and personal data.`
                                  )
                                ) {
                                  return;
                                }
                                setBusyId(u.id);
                                const res = await deleteUserAdmin(u.id, u.username);
                                setBusyId(null);
                                if (res.error) return notify("error", res.error);
                                setUserList((prev) => prev.filter((x) => x.id !== u.id));
                                notify("success", `Deleted @${u.username}.`);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* THEMES, SEASONAL BANNER & FEATURE FLAGS */}
      {activeTab === "themes" && (
        <div className="space-y-6">
          {/* Seasonal Presets */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-brand-500" /> Seasonal &amp; Brand Themes
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Pick a preset or choose custom hex colors. Changes apply across the entire website immediately after saving.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {THEME_PRESETS.map((preset) => {
                const selected = themePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setThemePreset(preset.id);
                      setCustomBrandHex(preset.brandHex);
                      setCustomVisitedHex(preset.visitedHex);
                    }}
                    className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all ${
                      selected
                        ? "border-brand-500 ring-2 ring-brand-500/30 bg-brand-50/40 dark:bg-slate-800/80"
                        : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        {preset.season}
                      </span>
                      <div className="flex -space-x-1.5">
                        <span
                          className="h-5 w-5 rounded-full border border-white shadow dark:border-slate-900"
                          style={{ backgroundColor: preset.brandHex }}
                        />
                        <span
                          className="h-5 w-5 rounded-full border border-white shadow dark:border-slate-900"
                          style={{ backgroundColor: preset.visitedHex }}
                        />
                      </div>
                    </div>
                    <p className="font-bold text-slate-900 dark:text-white">{preset.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {preset.description}
                    </p>
                  </button>
                );
              })}

              {/* Custom Palette Card */}
              <button
                type="button"
                onClick={() => setThemePreset("custom")}
                className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all ${
                  themePreset === "custom"
                    ? "border-brand-500 ring-2 ring-brand-500/30 bg-brand-50/40 dark:bg-slate-800/80"
                    : "border-dashed border-slate-300 hover:border-slate-400 dark:border-slate-600"
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Custom
                </span>
                <p className="font-bold text-slate-900 dark:text-white">Custom Hex Colors</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pick any primary brand color and visited badge color below.
                </p>
              </button>
            </div>

            {/* Color Pickers + Live Preview */}
            <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200 pt-6 lg:grid-cols-2 dark:border-slate-800">
              <div className="space-y-4">
                <h3 className="font-bold text-sm uppercase tracking-wide text-slate-500">
                  Palette Colors
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium block">Primary Brand Color</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={customBrandHex}
                        onChange={(e) => {
                          setThemePreset("custom");
                          setCustomBrandHex(e.target.value);
                        }}
                        className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
                      />
                      <input
                        type="text"
                        value={customBrandHex}
                        onChange={(e) => {
                          setThemePreset("custom");
                          setCustomBrandHex(e.target.value);
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </label>

                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium block">Visited Badge Color</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={customVisitedHex}
                        onChange={(e) => {
                          setThemePreset("custom");
                          setCustomVisitedHex(e.target.value);
                        }}
                        className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
                      />
                      <input
                        type="text"
                        value={customVisitedHex}
                        onChange={(e) => {
                          setThemePreset("custom");
                          setCustomVisitedHex(e.target.value);
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </label>
                </div>
              </div>

              {/* Live Preview */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-3">
                  Live Preview (Primary + Secondary Accents)
                </p>
                {announcementEnabled && announcementText.trim() && (
                  <div
                    className="mb-3 rounded-lg px-3 py-1.5 text-center text-xs font-medium text-white border-b-2"
                    style={{
                      backgroundColor: previewColors.brandHex,
                      borderBottomColor: previewColors.visitedHex,
                    }}
                  >
                    {announcementText}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-sm"
                    style={{ backgroundColor: previewColors.brandHex }}
                  >
                    Explore Restaurants
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm"
                    style={{ backgroundColor: previewColors.visitedHex }}
                  >
                    <Check className="h-3.5 w-3.5" /> Visited
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <MapPin className="h-3.5 w-3.5" style={{ color: previewColors.visitedHex }} />
                    San Juan
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Come
                    <span style={{ color: previewColors.brandHex }}>PR</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Seasonal Announcement Banner */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">Seasonal Announcement Banner</h2>
                <p className="text-xs text-slate-500">
                  Show a colored notice bar at the top of the website for holidays, events, or food guides.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium">
                <input
                  type="checkbox"
                  checked={announcementEnabled}
                  onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                  className="h-4 w-4 accent-brand-500"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="font-medium block">Banner Message</span>
                <input
                  type="text"
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="Felices Fiestas! Discover the best lechoneras in PR."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium block">Optional Link</span>
                <input
                  type="text"
                  value={announcementLink}
                  onChange={(e) => setAnnouncementLink(e.target.value)}
                  placeholder="/explore?q=lechonera"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            </div>
          </div>

          {/* Feature & Moderation Controls */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold">Moderation &amp; Feature Controls</h2>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <label className="flex items-start justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <p className="font-semibold text-sm">Community Ratings</p>
                  <p className="text-xs text-slate-500">
                    Currently paused while moderation tools &amp; automation are being built. Turning this on later will re-enable public ComePR ratings.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={communityRatingsEnabled}
                  onChange={(e) => setCommunityRatingsEnabled(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-brand-500"
                />
              </label>

              <label className="flex items-start justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <p className="font-semibold text-sm">Auto-Approve User Submissions</p>
                  <p className="text-xs text-slate-500">
                    When disabled (recommended), new restaurants submitted by users enter the Pending Queue for admin review first.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoApproveSubmissions}
                  onChange={(e) => setAutoApproveSubmissions(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-brand-500"
                />
              </label>
            </div>
          </div>

          {/* Phone Notifications Status Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Bell className="h-5 w-5 text-brand-500" /> Phone Notifications
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {notifyConfigured
                    ? notifyProvider === "discord-bot"
                      ? "Connected via Discord Bot with interactive Approve / Reject buttons. Alerts include bug reports, feature requests, restaurant reports, and pending submissions."
                      : `Connected via ${notifyProvider?.toUpperCase() ?? "Webhook"}. You'll receive alerts for bug reports, feature requests, restaurant reports, and pending submissions.`
                    : "Not configured yet. Add Discord Bot env vars (interactive Approve/Reject buttons) or ADMIN_NOTIFY_WEBHOOK_URL in Vercel."}
                </p>
              </div>
              <button
                type="button"
                disabled={!notifyConfigured || testingNotify}
                onClick={async () => {
                  setTestingNotify(true);
                  const res = await sendTestNotificationAdmin();
                  setTestingNotify(false);
                  if (res.error) return notify("error", res.error);
                  notify("success", "Test notification sent! Check your phone.");
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {testingNotify ? "Sending..." : "Send Test Alert"}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleSaveSettings}
              className="rounded-xl bg-brand-500 px-6 py-3 text-sm font-bold text-white shadow hover:bg-brand-600 disabled:opacity-60 transition-colors"
            >
              {savingSettings ? "Saving..." : "Save Theme & Settings"}
            </button>
          </div>
        </div>
      )}

      {/* AUDIT LOG */}
      {activeTab === "audit" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {auditLogs.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No audit events recorded yet. Actions you take in this dashboard will appear here.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3">
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">
                        {log.action}
                      </code>
                    </td>
                    <td className="px-4 py-3">{log.summary}</td>
                    <td className="px-4 py-3 text-slate-500">{log.actor_label}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {/* Rename Username Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setRenameTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Change Username</h3>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Currently <span className="font-semibold">@{renameTarget.username}</span>. Automatic profanity moderation and uniqueness checks still apply.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">New Username</label>
              <input
                type="text"
                value={renameInput}
                onChange={(e) => {
                  setRenameInput(e.target.value);
                  setRenameError(null);
                }}
                placeholder="new_username"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              {renameError && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{renameError}</p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === renameTarget.id}
                onClick={async () => {
                  const target = renameTarget;
                  setBusyId(target.id);
                  setRenameError(null);
                  const res = await updateUsernameAdmin(
                    target.id,
                    target.username,
                    renameInput
                  );
                  setBusyId(null);
                  if (res.error) {
                    setRenameError(res.error);
                    return;
                  }
                  const updated = res.username || renameInput.trim().toLowerCase();
                  setUserList((prev) =>
                    prev.map((x) => (x.id === target.id ? { ...x, username: updated } : x))
                  );
                  setRenameTarget(null);
                  notify("success", `Renamed @${target.username} → @${updated}.`);
                }}
                className="rounded-lg bg-brand-500 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
              >
                Save Username
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ban User Modal */}
      {banTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setBanTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Ban @{banTarget.username}</h3>
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              This prevents the user from signing in or refreshing their session. You can unban them anytime.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">Reason (optional)</label>
              <input
                type="text"
                value={banReasonInput}
                onChange={(e) => setBanReasonInput(e.target.value)}
                placeholder="Spam submissions, abusive behavior..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === banTarget.id}
                onClick={async () => {
                  const target = banTarget;
                  setBusyId(target.id);
                  const res = await banUserAdmin(
                    target.id,
                    target.username,
                    true,
                    banReasonInput
                  );
                  setBusyId(null);
                  setBanTarget(null);
                  if (res.error) return notify("error", res.error);
                  setUserList((prev) =>
                    prev.map((x) =>
                      x.id === target.id
                        ? {
                            ...x,
                            is_banned: true,
                            ban_reason: banReasonInput.trim() || null,
                          }
                        : x
                    )
                  );
                  notify(
                    "success",
                    res.warning
                      ? `Banned @${target.username}. Note: ${res.warning}`
                      : `Banned @${target.username}.`
                  );
                }}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                Confirm Ban
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
