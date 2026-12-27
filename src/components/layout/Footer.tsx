import Link from "next/link";
import { ComePRLogo } from "@/components/brand/ComePRLogo";
import { ReportIssueLink } from "@/components/layout/ReportIssueLink";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <ComePRLogo />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Your complete restaurant discovery platform, rating hub, and personal food journal across all 78 municipalities of Puerto Rico.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Explore</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/" className="hover:text-brand-500">Home</Link></li>
              <li><Link href="/explore" className="hover:text-brand-500">Explore Restaurants</Link></li>
              <li><Link href="/map" className="hover:text-brand-500">Interactive PR Map</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Your Food Life</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/my-places" className="hover:text-brand-500">My Places &amp; Journal</Link></li>
              <li><Link href="/municipalities" className="hover:text-brand-500">78-Municipality Tracker</Link></li>
              <li><Link href="/stats" className="hover:text-brand-500">Statistics Dashboard</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Community</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/add" className="hover:text-brand-500">Add a Restaurant</Link></li>
              <li><Link href="/my-places?tab=collections" className="hover:text-brand-500">Collections</Link></li>
              <li><Link href="/settings" className="hover:text-brand-500">Account Settings</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 flex flex-col sm:flex-row justify-between gap-2">
          <p>© {new Date().getFullYear()} ComePR. Built for exploring Puerto Rico&apos;s food culture.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p>Map data © OpenStreetMap contributors. Google ratings shown separately when configured.</p>
            <ReportIssueLink
              label="Report issues"
              className="text-[11px] text-slate-400/70 hover:text-slate-600 dark:text-slate-600 dark:hover:text-slate-400 transition-colors"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}