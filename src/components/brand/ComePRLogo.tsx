import Link from "next/link";

export function ComePRLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 group focus:outline-none">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm transition-transform group-hover:scale-105">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M16 4C10.5 4 6 8.5 6 14c0 7.2 10 14 10 14s10-6.8 10-14c0-5.5-4.5-10-10-10z"
            fill="currentColor"
          />
          <circle cx="16" cy="13.5" r="3.5" className="fill-visited-500" />
        </svg>
      </span>
      {!compact && (
        <span className="flex items-baseline text-xl font-extrabold tracking-tight">
          <span className="text-slate-900 dark:text-white">Come</span>
          <span className="text-brand-500">PR</span>
        </span>
      )}
    </Link>
  );
}