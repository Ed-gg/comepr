"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, UserCheck, Loader2 } from "lucide-react";
import { toggleFollow } from "@/app/actions/social";

interface FollowButtonProps {
  targetUserId: string;
  targetUsername: string;
  initialFollowing: boolean;
  isLoggedIn: boolean;
  size?: "sm" | "md";
  onToggle?: (nextFollowing: boolean) => void;
}

export function FollowButton({
  targetUserId,
  targetUsername,
  initialFollowing,
  isLoggedIn,
  size = "md",
  onToggle,
}: FollowButtonProps) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (!isLoggedIn) {
      router.push(`/login?next=${encodeURIComponent(`/users/${targetUsername}`)}`);
      return;
    }

    setBusy(true);
    setError(null);
    const res = await toggleFollow(targetUserId, targetUsername);
    setBusy(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    const next = Boolean(res.following);
    setFollowing(next);
    onToggle?.(next);
    router.refresh();
  }

  const sizing =
    size === "sm" ? "px-3 py-1.5 text-xs rounded-lg" : "px-4 py-2 text-sm rounded-xl";

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={handleClick}
        className={`inline-flex shrink-0 items-center justify-center gap-1.5 font-semibold transition-colors disabled:opacity-60 ${sizing} ${
          following
            ? "border border-slate-300 bg-white text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            : "bg-brand-500 text-white hover:bg-brand-600"
        }`}
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : following ? (
          <UserCheck className="h-3.5 w-3.5" />
        ) : (
          <UserPlus className="h-3.5 w-3.5" />
        )}
        <span>{following ? "Following" : "Follow"}</span>
      </button>
      {error && <span className="text-[11px] text-red-500">{error}</span>}
    </div>
  );
}
