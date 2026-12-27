"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/notifications";
import { getSiteUrl } from "@/lib/site-url";

const feedbackSchema = z.object({
  category: z.enum(["bug", "feature_request", "wrong_data", "other"]),
  message: z
    .string()
    .trim()
    .min(5, "Please write at least a few words describing the issue.")
    .max(2000, "Please keep your message under 2,000 characters."),
  page_url: z.string().trim().max(500).optional().nullable(),
  contact_email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable()
    .refine((v) => !v || z.string().email().safeParse(v).success, {
      message: "Please enter a valid email address or leave it blank.",
    }),
});

const CATEGORY_TITLES: Record<string, string> = {
  bug: "Bug Report",
  feature_request: "Feature Request",
  wrong_data: "Wrong Info Report",
  other: "Site Feedback",
};

export async function submitSiteFeedback(
  formData: FormData
): Promise<{ ok?: boolean; error?: string }> {
  const parsed = feedbackSchema.safeParse({
    category: String(formData.get("category") || "bug"),
    message: String(formData.get("message") || ""),
    page_url: String(formData.get("page_url") || "").trim() || null,
    contact_email: String(formData.get("contact_email") || "").trim() || null,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Please check your report details.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("site_feedback").insert({
    category: parsed.data.category,
    message: parsed.data.message,
    page_url: parsed.data.page_url || null,
    contact_email: parsed.data.contact_email || user?.email || null,
    user_id: user?.id ?? null,
  });

  if (error) {
    return {
      error: error.message.includes("site_feedback")
        ? "Issue reporting is almost ready — please run migration 009 in Supabase."
        : error.message,
    };
  }

  // Fire-and-forget phone notification (non-blocking for user UX)
  const label = CATEGORY_TITLES[parsed.data.category] ?? "Site Feedback";
  const pageLine = parsed.data.page_url ? `\nPage: ${parsed.data.page_url}` : "";
  const contactLine =
    parsed.data.contact_email || user?.email
      ? `\nFrom: ${parsed.data.contact_email || user?.email}`
      : "";

  void notifyAdmin({
    title: `ComePR: New ${label}`,
    body: `${parsed.data.message.slice(0, 300)}${pageLine}${contactLine}`,
    priority: parsed.data.category === "bug" ? "high" : "default",
    tags: [parsed.data.category === "bug" ? "bug" : "memo"],
    clickUrl: `${getSiteUrl()}/admin`,
  });

  revalidatePath("/admin");
  return { ok: true };
}
