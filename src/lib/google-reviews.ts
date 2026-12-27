import { createAdminClient } from "@/lib/supabase/admin";

export interface GoogleMapReview {
  id: string;
  rating: number;
  relativeTime: string | null;
  publishTime: string | null;
  text: string | null;
  authorName: string;
  authorUri: string | null;
  authorPhotoUrl: string | null;
  googleMapsUri: string | null;
}

interface GooglePlacesReviewResponse {
  reviews?: {
    name?: string;
    rating?: number;
    relativePublishTimeDescription?: string;
    publishTime?: string;
    text?: { text?: string };
    originalText?: { text?: string };
    authorAttribution?: {
      displayName?: string;
      uri?: string;
      photoUri?: string;
    };
    googleMapsUri?: string;
  }[];
}

const REVIEWS_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const globalCache = globalThis as unknown as {
  __comeprGoogleReviewsCacheV3?: Map<
    string,
    { reviews: GoogleMapReview[]; fetchedAt: number }
  >;
};

function getMemoryCache() {
  if (!globalCache.__comeprGoogleReviewsCacheV3) {
    globalCache.__comeprGoogleReviewsCacheV3 = new Map();
  }
  return globalCache.__comeprGoogleReviewsCacheV3;
}

/**
 * Fetches up to 5 real Google Maps reviews for a restaurant via Google Places API v1
 * and caches them in Supabase (`google_reviews_cache`) for 30 days to stay within the
 * free tier (1,000 Enterprise requests/month).
 *
 * Note: Places API (New) returns Google's 5 relevance-selected reviews and does not
 * expose a server-side "sort by newest" parameter.
 */
export async function getGooglePlaceReviews(
  placeId: string | null | undefined
): Promise<GoogleMapReview[]> {
  if (!placeId) return [];

  const memCache = getMemoryCache();
  const memCached = memCache.get(placeId);
  if (memCached && Date.now() - memCached.fetchedAt < REVIEWS_TTL_MS) {
    return memCached.reviews;
  }

  // L2 persistent cache in Supabase
  const admin = createAdminClient();
  let staleReviews: GoogleMapReview[] | null = null;

  if (admin) {
    try {
      const { data: row } = await admin
        .from("google_reviews_cache")
        .select("reviews, fetched_at")
        .eq("place_id", placeId)
        .maybeSingle();

      if (row) {
        const fetchedAtMs = Date.parse(row.fetched_at as string);
        const cachedReviews = Array.isArray(row.reviews)
          ? (row.reviews as GoogleMapReview[])
          : [];

        if (Number.isFinite(fetchedAtMs) && Date.now() - fetchedAtMs < REVIEWS_TTL_MS) {
          memCache.set(placeId, { reviews: cachedReviews, fetchedAt: fetchedAtMs });
          return cachedReviews;
        }

        // Keep stale copy as fallback if Google API fails or hits quota
        staleReviews = cachedReviews;
      }
    } catch {
      // Cache read failed; fall through to API fetch
    }
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return staleReviews ?? [];

  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "reviews",
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return staleReviews ?? [];
    }

    const data = (await res.json()) as GooglePlacesReviewResponse;
    const reviews: GoogleMapReview[] = (data.reviews ?? [])
      .slice(0, 5)
      .map((r, idx) => ({
        id: r.name || `${placeId}-${idx}`,
        rating: typeof r.rating === "number" ? r.rating : 0,
        relativeTime: r.relativePublishTimeDescription ?? null,
        publishTime: r.publishTime ?? null,
        text: r.text?.text ?? r.originalText?.text ?? null,
        authorName: r.authorAttribution?.displayName || "Google User",
        authorUri: r.authorAttribution?.uri ?? null,
        authorPhotoUrl: r.authorAttribution?.photoUri ?? null,
        googleMapsUri: r.googleMapsUri ?? null,
      }))
      .filter((r) => r.rating > 0 || Boolean(r.text))
      .sort((a, b) => {
        const tA = a.publishTime ? Date.parse(a.publishTime) : 0;
        const tB = b.publishTime ? Date.parse(b.publishTime) : 0;
        return tB - tA;
      });

    const nowMs = Date.now();
    memCache.set(placeId, { reviews, fetchedAt: nowMs });

    if (admin) {
      try {
        await admin.from("google_reviews_cache").upsert(
          {
            place_id: placeId,
            reviews,
            fetched_at: new Date(nowMs).toISOString(),
          },
          { onConflict: "place_id" }
        );
      } catch {
        // Non-fatal: reviews still returned for this request
      }
    }

    return reviews;
  } catch {
    return staleReviews ?? [];
  }
}
