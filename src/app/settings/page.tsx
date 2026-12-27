import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings, LogOut, CheckCircle2, AlertTriangle, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { updateProfile, signOutUser } from "@/app/actions/profile";
import { AvatarUploader } from "@/components/settings/AvatarUploader";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, username, bio, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-7 w-7 text-brand-500" /> Account Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Signed in as <span className="font-semibold">{user.email}</span>
          </p>
        </div>
        {profile?.username && (
          <Link
            href={`/users/${encodeURIComponent(profile.username)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            View Public Profile <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {saved === "1" && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Profile saved!
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <AvatarUploader
        userId={user.id}
        initialUrl={profile?.avatar_url ?? null}
        displayName={profile?.full_name || profile?.username || user.email || null}
      />

      <form
        action={updateProfile}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <label className="block text-xs font-semibold mb-1">Full Name</label>
          <input
            name="full_name"
            defaultValue={profile?.full_name || ""}
            placeholder="Your name"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Username</label>
          <input
            name="username"
            defaultValue={profile?.username || ""}
            placeholder="yourhandle"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Bio</label>
          <textarea
            name="bio"
            rows={3}
            maxLength={300}
            defaultValue={profile?.bio || ""}
            placeholder="Food lover exploring all 78 towns..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Shown on your public profile (up to 300 characters).
          </p>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600"
        >
          Save Profile
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 flex items-center justify-between dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="font-semibold text-sm">Sign Out</p>
          <p className="text-xs text-slate-500">Log out of ComePR on this device.</p>
        </div>
        <form action={signOutUser}>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </form>
      </div>
    </div>
  );
}