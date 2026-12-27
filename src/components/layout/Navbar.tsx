"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  MapPin,
  Plus,
  Sun,
  Moon,
  BarChart3,
  Settings,
  ShieldCheck,
  Menu,
  X,
  Home,
  UtensilsCrossed,
  Map as MapIcon,
  Bookmark,
  LogIn,
  UserPlus,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/profile/Avatar";
import { AdminBadge } from "@/components/profile/AdminBadge";
import { ReportIssueLink } from "@/components/layout/ReportIssueLink";

interface NavbarProfile {
  id: string;
  username?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  role?: string | null;
}

export function Navbar({ profile }: { profile: NavbarProfile | null }) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const dark = mounted ? resolvedTheme === "dark" : true;

  function toggleTheme() {
    setTheme(dark ? "light" : "dark");
  }

  const navLinks = [
    { href: "/", label: "Home", icon: Home, showOnMobileBar: true },
    { href: "/explore", label: "Explore", icon: UtensilsCrossed, showOnMobileBar: true },
    { href: "/map", label: "Map", icon: MapIcon, showOnMobileBar: true },
    { href: "/friends", label: "Friends", icon: Users, showOnMobileBar: false },
    { href: "/my-places", label: "My Places", icon: Bookmark, showOnMobileBar: false },
  ];

  const isActiveLink = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Brand Logo (icon-only on mobile, full wordmark on desktop) */}
        <Link href="/" aria-label="ComePR Home" className="flex items-center gap-2 shrink-0">
          <span className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white shadow-sm">
            <MapPin className="h-5 w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-visited-500 ring-2 ring-white dark:ring-slate-950" />
          </span>
          <span className="hidden md:inline text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            Come<span className="text-brand-500">PR</span>
          </span>
        </Link>

        {/* Mobile Quick Navigation (Home, Explore, Map) */}
        <nav className="flex md:hidden items-center gap-1" aria-label="Mobile navigation">
          {navLinks
            .filter((link) => link.showOnMobileBar)
            .map((link) => {
              const active = isActiveLink(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-brand-500/15 text-brand-500"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
        </nav>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {navLinks.map((link) => {
            const active = isActiveLink(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand-500/15 text-brand-500"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {profile ? (
            <>
              {/* Desktop-only controls (hidden on mobile; available inside hamburger menu) */}
              <Link
                href="/add"
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-600 transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Add Place</span>
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                title="Toggle theme"
                aria-label="Toggle color theme"
                className="hidden md:inline-flex rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              <Link
                href="/stats"
                title="My Statistics"
                aria-label="My Statistics"
                className="hidden md:inline-flex rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <BarChart3 className="h-5 w-5" />
              </Link>

              <Link
                href="/settings"
                title="Account Settings"
                aria-label="Account Settings"
                className="hidden md:inline-flex rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Settings className="h-5 w-5" />
              </Link>

              {profile.role === "admin" && (
                <Link
                  href="/admin"
                  title="Admin Dashboard"
                  aria-label="Admin Dashboard"
                  className="hidden md:inline-flex rounded-lg p-2 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                >
                  <ShieldCheck className="h-5 w-5" />
                </Link>
              )}

              <Link
                href={profile.username ? `/users/${encodeURIComponent(profile.username)}` : "/settings"}
                title={profile.full_name || profile.username || "Profile"}
                className="hidden md:flex rounded-full hover:ring-2 hover:ring-brand-500 transition-shadow"
              >
                <Avatar
                  src={profile.avatar_url}
                  name={profile.full_name || profile.username}
                  size="sm"
                />
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleTheme}
                title="Toggle theme"
                aria-label="Toggle color theme"
                className="hidden md:inline-flex rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              <Link
                href="/login"
                className="hidden md:inline-flex rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Log in
              </Link>

              <Link
                href="/register"
                className="hidden md:inline-flex rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
              >
                Sign up
              </Link>
            </>
          )}

          {/* High-contrast Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-900 shadow-sm transition-colors hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg dark:border-slate-800 dark:bg-slate-950">
          <div className="space-y-1">
            {profile && (
              <>
                <Link
                  href={profile.username ? `/users/${encodeURIComponent(profile.username)}` : "/settings"}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Avatar
                    src={profile.avatar_url}
                    name={profile.full_name || profile.username}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate leading-tight">
                      <span className="truncate">
                        {profile.full_name || profile.username || "My Account"}
                      </span>
                      {profile.role === "admin" && <AdminBadge />}
                    </p>
                    {profile.username && (
                      <p className="truncate text-xs font-normal text-slate-500 dark:text-slate-400">
                        @{profile.username}
                      </p>
                    )}
                  </div>
                </Link>

                <Link
                  href="/friends"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActiveLink("/friends")
                      ? "bg-brand-500/15 text-brand-500"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <Users className="h-4 w-4 shrink-0 text-brand-500" />
                  <span>Friends</span>
                </Link>

                <Link
                  href="/my-places"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActiveLink("/my-places")
                      ? "bg-brand-500/15 text-brand-500"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <Bookmark className="h-4 w-4 shrink-0 text-brand-500" />
                  <span>My Places</span>
                </Link>

                <Link
                  href="/stats"
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActiveLink("/stats")
                      ? "bg-brand-500/15 text-brand-500"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <BarChart3 className="h-4 w-4 shrink-0 text-brand-500" />
                  <span>My Statistics</span>
                </Link>

                {profile.role === "admin" && (
                  <Link
                    href="/admin"
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span>Admin Dashboard</span>
                  </Link>
                )}
              </>
            )}

            {/* Theme Switch inside hamburger menu */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span className="flex items-center gap-3">
                {dark ? (
                  <Sun className="h-4 w-4 shrink-0 text-brand-500" />
                ) : (
                  <Moon className="h-4 w-4 shrink-0 text-brand-500" />
                )}
                <span>{dark ? "Dark Mode" : "Light Mode"}</span>
              </span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  dark ? "bg-brand-500" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    dark ? "translate-x-[18px]" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Bottom Action Button */}
          {profile ? (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <Link
                href="/add"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Add Place</span>
              </Link>
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <Link
                href="/login"
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogIn className="h-4 w-4 text-brand-500" />
                <span>Log in</span>
              </Link>
              <Link
                href="/register"
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-500 px-3 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
              >
                <UserPlus className="h-4 w-4" />
                <span>Sign up</span>
              </Link>
            </div>
          )}

          {/* Subtle Report Issues link */}
          <div className="pt-2 text-center">
            <ReportIssueLink
              label="Report issues"
              className="text-[11px] text-slate-400/75 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
            />
          </div>
        </div>
      )}
    </header>
  );
}
