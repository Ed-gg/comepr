"use client";

import { useState } from "react";
import { Search, MapPin, Sparkles, Loader2, CheckCircle2, AlertCircle, DollarSign } from "lucide-react";
import { addRestaurant } from "@/app/actions/restaurants";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import type { Municipality } from "@/types/database";

interface PlaceResult {
  google_place_id: string | null;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  website: string;
  google_maps_url: string;
  google_rating: number | null;
  google_review_count: number | null;
  price_range: number;
  primary_cuisine?: string;
  main_photo_url: string;
  photo_urls?: string[];
}

export function AddRestaurantClient({
  municipalities,
  isAdmin = false,
}: {
  municipalities: Municipality[];
  isAdmin?: boolean;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<PlaceResult[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedPending, setSubmittedPending] = useState(false);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [municipalityId, setMunicipalityId] = useState("");
  const [primaryCuisine, setPrimaryCuisine] = useState("");
  const [priceRange, setPriceRange] = useState("2");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [googlePlaceId, setGooglePlaceId] = useState("");
  const [mainPhotoUrl, setMainPhotoUrl] = useState("");
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [googleRating, setGoogleRating] = useState("");
  const [googleReviewCount, setGoogleReviewCount] = useState("");

  async function handleGoogleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchError(null);

    try {
      const res = await fetch("/api/places/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error || "Search failed");
        setResults([]);
      } else {
        setResults(data.places ?? []);
      }
    } catch {
      setSearchError("Network error while searching Google Places.");
    } finally {
      setSearching(false);
    }
  }

  function applyPlace(p: PlaceResult) {
    setName(p.name);
    setAddress(p.address);
    setPhone(p.phone);
    setWebsite(p.website);
    setGoogleMapsUrl(p.google_maps_url);
    setGooglePlaceId(p.google_place_id ?? "");
    setMainPhotoUrl(p.main_photo_url ?? "");
    setPhotoUrls(
      p.photo_urls && p.photo_urls.length > 0
        ? p.photo_urls.slice(0, 6)
        : p.main_photo_url
        ? [p.main_photo_url]
        : []
    );
    if (p.primary_cuisine) setPrimaryCuisine(p.primary_cuisine);
    setLatitude(p.latitude !== null ? String(p.latitude) : "");
    setLongitude(p.longitude !== null ? String(p.longitude) : "");
    setGoogleRating(p.google_rating !== null ? String(p.google_rating) : "");
    setGoogleReviewCount(p.google_review_count !== null ? String(p.google_review_count) : "");
    setPriceRange(String(p.price_range || 2));

    const addrLower = p.address.toLowerCase();
    const matched = municipalities.find((m) => addrLower.includes(m.name.toLowerCase()));
    if (matched) setMunicipalityId(String(matched.id));

    setResults([]);
  }

  async function handleSubmit(formData: FormData) {
    setSubmitting(true);
    setSubmitError(null);
    setSubmittedPending(false);

    const res = await addRestaurant(formData);
    setSubmitting(false);

    if (res?.error) {
      setSubmitError(res.error);
    } else if (res?.pending) {
      setSubmittedPending(true);
      setName("");
      setAddress("");
      setDescription("");
      setMainPhotoUrl("");
      setPhotoUrls([]);
      setGooglePlaceId("");
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">
          {isAdmin ? "Add a Restaurant (Admin)" : "Request a Restaurant"}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isAdmin
            ? "As an admin, places you add publish immediately. Duplicates are auto-blocked."
            : "Suggest a spot to add to ComePR. Duplicates are automatically rejected, and new spots go to the admin for approval."}
        </p>
      </div>

      {submitError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-500">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {submittedPending && (
        <div className="flex items-start gap-2.5 rounded-xl border border-visited-500/40 bg-visited-500/10 p-4 text-sm text-visited-500">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>Request submitted! It will appear on ComePR once approved by an admin.</span>
        </div>
      )}

      {/* Google Places Search Box */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-500 flex items-center gap-1.5 mb-3">
          <Sparkles className="h-3.5 w-3.5" /> Quick Fill with Google Places
        </p>
        <form onSubmit={handleGoogleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search e.g. 'El Mesón Aguadilla' or 'Brescia Pizza'..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </button>
        </form>

        {searchError && <p className="mt-2 text-xs text-red-500">{searchError}</p>}

        {results.length > 0 && (
          <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {results.map((p, idx) => (
              <button
                key={`${p.google_place_id}-${idx}`}
                type="button"
                onClick={() => applyPlace(p)}
                className="flex w-full items-start justify-between gap-3 p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <p className="text-sm font-bold">{p.name}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3 w-3 text-brand-500 shrink-0" /> {p.address}
                  </p>
                </div>
                {p.google_rating !== null && (
                  <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                    {p.google_rating} ★
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Submission Form */}
      <form
        action={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <input type="hidden" name="google_place_id" value={googlePlaceId} />
        <input type="hidden" name="google_maps_url" value={googleMapsUrl} />
        <input type="hidden" name="latitude" value={latitude} />
        <input type="hidden" name="longitude" value={longitude} />
        <input type="hidden" name="google_rating" value={googleRating} />
        <input type="hidden" name="google_review_count" value={googleReviewCount} />
        <input type="hidden" name="gallery_photo_urls" value={JSON.stringify(photoUrls)} />

        {mainPhotoUrl && (
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <img
                src={mainPhotoUrl}
                alt={name || "Restaurant preview"}
                className="h-48 w-full object-cover"
              />
            </div>
            {photoUrls.length > 1 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {photoUrls.length} gallery photos will be saved automatically
                </p>
                <div className="grid grid-cols-6 gap-1.5">
                  {photoUrls.slice(0, 6).map((url, idx) => (
                    <img
                      key={`${url}-${idx}`}
                      src={url}
                      alt={`${name || "Restaurant"} preview ${idx + 1}`}
                      className={`h-14 w-full rounded-lg object-cover border ${
                        idx === 0
                          ? "border-brand-500 ring-1 ring-brand-500/40"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Restaurant Name *</label>
            <input
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., La Casita Blanca"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Photo URL (auto-filled)</label>
            <input
              name="main_photo_url"
              value={mainPhotoUrl}
              onChange={(e) => setMainPhotoUrl(e.target.value)}
              placeholder="Auto-filled from Google Places, or paste an image URL"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Municipality *</label>
            <input type="hidden" name="municipality_id" value={municipalityId} />
            <FilterDropdown
              value={municipalityId}
              onChange={setMunicipalityId}
              options={municipalities.map((m) => ({
                value: String(m.id),
                label: m.name,
                sublabel: m.region,
              }))}
              placeholder="Select town..."
              searchPlaceholder="Search town or region..."
              icon={<MapPin className="h-4 w-4" />}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Primary Cuisine</label>
            <input
              name="primary_cuisine"
              value={primaryCuisine}
              onChange={(e) => setPrimaryCuisine(e.target.value)}
              placeholder="Puerto Rican, Pizza, Ramen, Coffee..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Address *</label>
            <input
              name="address"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street address, town, PR"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Price Range</label>
            <input type="hidden" name="price_range" value={priceRange} />
            <FilterDropdown
              value={priceRange}
              onChange={(val) => setPriceRange(val || "2")}
              options={[
                { value: "1", label: "$ — Budget" },
                { value: "2", label: "$$ — Moderate" },
                { value: "3", label: "$$$ — Upscale" },
                { value: "4", label: "$$$$ — Fine Dining" },
              ]}
              placeholder="Select price..."
              searchable={false}
              icon={<DollarSign className="h-4 w-4" />}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input
              name="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(787) 555-0199"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Website</label>
            <input
              name="website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Description</label>
            <textarea
              name="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What makes this place worth visiting?"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" name="is_local_business" defaultChecked />
          <span>Local Puerto Rican business</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {submitting
            ? "Submitting..."
            : isAdmin
            ? "Publish Restaurant"
            : "Submit Request for Approval"}
        </button>
      </form>
    </div>
  );
}