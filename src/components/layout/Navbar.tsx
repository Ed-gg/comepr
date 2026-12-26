"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MapPin,
  Plus,
  Sun,
  Moon,
  BarChart3,
  Settings,
  ShieldCheck,
  User,
  Menu,
  X,
} from "lucide-react";

interface NavbarProfile {
  id: string;
  username?: string | null;
  full_name?: string | null;
  avatar_url?: string | null;
  role?: string | null;
}

export function Navbar({ profile }: { profile: NavbarProfile | null }) {
  const pathname = usePathname();
  const [dark, setDark] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setDark(isDark);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  const navLinks = [
    { href: "/", label: "Discover" },
    { href: "/explore", label: "Explore" },
    { href: "/map", label: "Map" },
    { href: "/my-places", label: "My Places" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-white">
            <MapPin className="h-5 w-5" />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            Come<span className="text-brand-500">PR</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand-500/15 text-brand-500"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {profile ? (
            <>
              {/* Desktop-only Add Place */}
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
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              {/* Desktop-only Stats */}
              <Link
                href="/stats"
                title="My Statistics"
                className="hidden md:inline-flex rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <BarChart3 className="h-5 w-5" />
              </Link>

              <Link
                href="/settings"
                title="Account Settings"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Settings className="h-5 w-5" />
              </Link>

              {profile.role === "admin" && (
                <Link
                  href="/admin"
                  title="Admin Dashboard"
                  className="hidden md:inline-flex rounded-lg p-2 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                >
                  <ShieldCheck className="h-5 w-5" />
                </Link>
              )}

              <Link
                href="/settings"
                title={profile.full_name || profile.username || "Profile"}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-slate-700 hover:ring-2 hover:ring-brand-500 dark:bg-slate-800 dark:text-slate-200"
              >
                <User className="h-4 w-4" />
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleTheme}
                title="Toggle theme"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              <Link
                href="/login"
                className="hidden sm:inline-flex rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Log in
              </Link>

              <Link
                href="/register"
                className="hidden sm:inline-flex rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
              >
                Sign up
              </Link>
            </>
          )}

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="inline-flex md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 dark:border-slate-800 dark:bg-slate-950">
          <nav className="flex flex-col space-y-1">
            {navLinks.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand-500/15 text-brand-500"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {profile ? (
            <div className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <Link
                href="/add"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                <span>Add Place</span>
              </Link>

              <Link
                href="/stats"
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <BarChart3 className="h-4 w-4 text-brand-500" />
                <span>My Statistics</span>
              </Link>

              {profile.role === "admin" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin Dashboard</span>
                </Link>
              )}
            </div>
          ) : (
            <div className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <Link
                href="/login"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="flex-1 rounded-lg bg-brand-500 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-brand-600"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}