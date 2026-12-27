"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { normalizeSearchText } from "@/lib/restaurants";

export interface FilterDropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  count?: number;
  group?: string;
}

interface FilterDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterDropdownOption[];
  placeholder: string;
  allLabel?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  icon?: ReactNode;
  className?: string;
  /** Optional quick-pick option values shown as chips at the top when not searching */
  quickPicks?: string[];
  /** Align popover to left or right edge of trigger */
  align?: "left" | "right";
}

export function FilterDropdown({
  value,
  onChange,
  options,
  placeholder,
  allLabel,
  searchPlaceholder = "Search...",
  searchable,
  icon,
  className = "",
  quickPicks = [],
  align = "left",
}: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isSearchable = searchable ?? options.length > 8;
  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Autofocus search input when opening
  useEffect(() => {
    if (open && isSearchable) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
    if (!open) setSearch("");
  }, [open, isSearchable]);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return options;
    return options.filter((opt) => {
      const hay = normalizeSearchText(`${opt.label} ${opt.sublabel || ""} ${opt.group || ""}`);
      return hay.includes(q);
    });
  }, [options, search]);

  const grouped = useMemo(() => {
    const hasGroups = filtered.some((o) => Boolean(o.group));
    if (!hasGroups) return [{ group: null as string | null, items: filtered }];

    const map = new Map<string, FilterDropdownOption[]>();
    for (const opt of filtered) {
      const key = opt.group || "Other";
      const list = map.get(key);
      if (list) list.push(opt);
      else map.set(key, [opt]);
    }
    return Array.from(map.entries()).map(([group, items]) => ({ group, items }));
  }, [filtered]);

  const quickPickOptions = useMemo(() => {
    if (quickPicks.length === 0) return [];
    const byValue = new Map(options.map((o) => [o.value, o]));
    return quickPicks
      .map((val) => byValue.get(val))
      .filter((o): o is FilterDropdownOption => Boolean(o));
  }, [options, quickPicks]);

  function handleSelect(nextValue: string) {
    onChange(nextValue);
    setOpen(false);
    setSearch("");
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
          value
            ? "border-brand-500/60 bg-brand-500/10 text-slate-900 dark:text-white"
            : open
            ? "border-brand-500 bg-white text-slate-900 dark:bg-slate-950 dark:text-white"
            : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-slate-600"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon && (
            <span className={`shrink-0 ${value ? "text-brand-500" : "text-slate-400"}`}>
              {icon}
            </span>
          )}
          <span className="truncate font-medium">
            {selected ? selected.label : placeholder}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {value && (
            <span
              role="button"
              tabIndex={0}
              aria-label={`Clear ${placeholder}`}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  e.preventDefault();
                  onChange("");
                }
              }}
              className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {/* Popover Menu */}
      {open && (
        <div
          role="listbox"
          className={`absolute ${align === "right" ? "right-0" : "left-0"} top-full z-50 mt-2 w-full min-w-[260px] max-w-[92vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
        >
          {/* Search Input */}
          {isSearchable && (
            <div className="border-b border-slate-100 p-2.5 dark:border-slate-800">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:bg-slate-950"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quick Picks */}
          {!search && quickPickOptions.length > 0 && (
            <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Popular
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickPickOptions.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelect(active ? "" : opt.value)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "bg-brand-500 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-brand-500/15 hover:text-brand-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-brand-500/20 dark:hover:text-brand-400"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scrollable Option List */}
          <div className="max-h-64 overflow-y-auto p-1.5">
            {allLabel && !search && (
              <button
                type="button"
                role="option"
                aria-selected={value === ""}
                onClick={() => handleSelect("")}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                  value === ""
                    ? "bg-brand-500/15 font-semibold text-brand-600 dark:text-brand-400"
                    : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                }`}
              >
                <span>{allLabel}</span>
                {value === "" && <Check className="h-4 w-4 shrink-0 text-brand-500" />}
              </button>
            )}

            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-slate-400">
                No matches for &ldquo;{search}&rdquo;
              </p>
            ) : (
              grouped.map(({ group, items }) => (
                <div key={group ?? "__all"} className="mt-1 first:mt-0">
                  {group && (
                    <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {group}
                    </p>
                  )}
                  {items.map((opt) => {
                    const active = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => handleSelect(opt.value)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                          active
                            ? "bg-brand-500/15 font-semibold text-brand-600 dark:text-brand-400"
                            : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{opt.label}</span>
                          {opt.sublabel && (
                            <span className="truncate text-[11px] font-normal text-slate-400">
                              {opt.sublabel}
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {typeof opt.count === "number" && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {opt.count}
                            </span>
                          )}
                          {active && <Check className="h-4 w-4 text-brand-500" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
