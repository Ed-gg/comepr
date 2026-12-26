import Link from "next/link";
import { ComePRLogo } from "@/components/brand/ComePRLogo";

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
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Discover</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/explore" className="hover:text-brand-500">Explore Restaurants</Link></li>
              <li><Link href="/map" className="hover:text-brand-500">Interactive PR Map</Link></li>
              <li><Link href="/tracker" className="hover:text-brand-500">78-Municipality Tracker</Link></li>
              <li><Link href="/compare" className="hover:text-brand-500">Compare Restaurants</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Your Food Life</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/visited" className="hover:text-brand-500">Visited Places</Link></li>
              <li><Link href="/want-to-visit" className="hover:text-brand-500">Want to Visit</Link></li>
              <li><Link href="/journal" className="hover:text-brand-500">Food Journal</Link></li>
              <li><Link href="/rankings" className="hover:text-brand-500">Personal Rankings</Link></li>
              <li><Link href="/stats" className="hover:text-brand-500">Statistics Dashboard</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Community</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/restaurants/new" className="hover:text-brand-500">Add a Restaurant</Link></li>
              <li><Link href="/collections" className="hover:text-brand-500">Collections</Link></li>
              <li><Link href="/settings" className="hover:text-brand-500">Account Settings</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 flex flex-col sm:flex-row justify-between gap-2">
          <p>© {new Date().getFullYear()} ComePR. Built for exploring Puerto Rico&apos;s food culture.</p>
          <p>Map data © OpenStreetMap contributors. Google ratings shown separately when configured.</p>
        </div>
      </div>
    </footer>
  );
}