import { ShieldCheck } from "lucide-react";

interface AdminBadgeProps {
  /** Show subtle "Admin" text beside the icon (defaults to icon-only). */
  showLabel?: boolean;
  size?: "xs" | "sm";
  className?: string;
}

/**
 * Subtle badge rendered next to an admin's name in reviews, replies, and profile headers.
 * Renders nothing unless the caller checks `role === "admin"`.
 */
export function AdminBadge({
  showLabel = false,
  size = "xs",
  className = "",
}: AdminBadgeProps) {
  const iconSize = size === "sm" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <span
      title="ComePR Admin"
      aria-label="ComePR Admin"
      className={`inline-flex shrink-0 items-center gap-0.5 align-middle text-amber-500/90 dark:text-amber-400/90 ${className}`}
    >
      <ShieldCheck className={iconSize} />
      {showLabel && (
        <span className="text-[10px] font-semibold uppercase tracking-wide">Admin</span>
      )}
    </span>
  );
}
