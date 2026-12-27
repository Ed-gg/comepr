import { createClient } from "@/lib/supabase/server";

export interface SiteSettings {
  theme_preset: string;
  custom_brand_hex: string;
  custom_visited_hex: string;
  announcement_enabled: boolean;
  announcement_text: string | null;
  announcement_link: string | null;
  community_ratings_enabled: boolean;
  auto_approve_submissions: boolean;
  updated_at?: string | null;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  theme_preset: "classic",
  custom_brand_hex: "#f25a19",
  custom_visited_hex: "#10b981",
  announcement_enabled: false,
  announcement_text: null,
  announcement_link: null,
  community_ratings_enabled: false,
  auto_approve_submissions: false,
  updated_at: null,
};

const SETTINGS_TTL_MS = 60 * 1000;

const globalSettingsCache = globalThis as unknown as {
  __comeprSiteSettings?: { value: SiteSettings; fetchedAt: number };
};

export function invalidateSiteSettingsCache() {
  globalSettingsCache.__comeprSiteSettings = undefined;
}

/**
 * Loads singleton site settings (theme, banner, moderation toggles) with a
 * graceful fallback to defaults so the app always renders even before running
 * migration 008_site_settings_and_moderation.sql.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  const cached = globalSettingsCache.__comeprSiteSettings;
  if (cached && Date.now() - cached.fetchedAt < SETTINGS_TTL_MS) {
    return cached.value;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("site_settings")
      .select(
        "theme_preset, custom_brand_hex, custom_visited_hex, announcement_enabled, announcement_text, announcement_link, community_ratings_enabled, auto_approve_submissions, updated_at"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_SITE_SETTINGS;
    }

    const value: SiteSettings = {
      theme_preset: data.theme_preset || "classic",
      custom_brand_hex: data.custom_brand_hex || "#f25a19",
      custom_visited_hex: data.custom_visited_hex || "#10b981",
      announcement_enabled: Boolean(data.announcement_enabled),
      announcement_text: data.announcement_text ?? null,
      announcement_link: data.announcement_link ?? null,
      community_ratings_enabled: Boolean(data.community_ratings_enabled),
      auto_approve_submissions: Boolean(data.auto_approve_submissions),
      updated_at: data.updated_at ?? null,
    };

    globalSettingsCache.__comeprSiteSettings = { value, fetchedAt: Date.now() };
    return value;
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}
