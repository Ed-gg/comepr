"use client";

import { useState } from "react";
import { User } from "lucide-react";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps["size"]>, { box: string; icon: string; text: string }> = {
  xs: { box: "h-6 w-6", icon: "h-3.5 w-3.5", text: "text-[10px]" },
  sm: { box: "h-8 w-8", icon: "h-4 w-4", text: "text-xs" },
  md: { box: "h-9 w-9", icon: "h-4 w-4", text: "text-sm" },
  lg: { box: "h-20 w-20", icon: "h-9 w-9", text: "text-2xl" },
};

function getInitials(name?: string | null): string | null {
  if (!name) return null;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ src, name, size = "sm", className = "" }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const styles = SIZE_CLASSES[size];
  const showImage = Boolean(src) && failedSrc !== src;
  const initials = getInitials(name);

  if (showImage) {
    return (
      <img
        src={src!}
        alt={name ? `${name}'s profile picture` : "Profile picture"}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src!)}
        className={`${styles.box} shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <span
      className={`flex ${styles.box} shrink-0 items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200 ${className}`}
    >
      {initials ? (
        <span className={styles.text}>{initials}</span>
      ) : (
        <User className={styles.icon} />
      )}
    </span>
  );
}
