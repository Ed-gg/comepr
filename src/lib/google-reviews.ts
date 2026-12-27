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

const REVIEWS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const globalCache = globalThis as unknown as {
  __comeprGoogleReviewsCacheV2?: Map<
    string,
    { reviews: GoogleMapReview[]; fetchedAt: number }
  >;
};

function getCache() {
  if (!globalCache.__comeprGoogleReviewsCacheV2) {
    globalCache.__comeprGoogleReviewsCacheV2 = new Map();
  }
  return globalCache.__comeprGoogleReviewsCacheV2;
}

/**
 * Fetches up to 5 real Google Maps reviews for a restaurant via Google Places API v1
 * and sorts them newest-first by publishTime.
 * Note: Places API (New) returns Google's 5 relevance-selected reviews and does not
 * expose a server-side "sort by newest" parameter.
 */
export async function getGooglePlaceReviews(
  placeId: string | null | undefined
): Promise<GoogleMapReview[]> {
  if (!placeId) return [];

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) return [];

  const cache = getCache();
  const cached = cache.get(placeId);
  if (cached && Date.now() - cached.fetchedAt < REVIEWS_TTL_MS) {
    return cached.reviews;
  }

  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "reviews",
        },
        next: { revalidate: 86400 },
      }
    );

    if (!res.ok) {
      return [];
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

    cache.set(placeId, { reviews, fetchedAt: Date.now() });
    return reviews;
  } catch {
    return [];
  }
}
