import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const PRICE_MAP: Record<string, number> = {
  PRICE_LEVEL_FREE: 1,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

// Lightweight per-user sliding window limiter (15 searches / minute)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 15;
const searchBuckets = new Map<string, number[]>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const recent = (searchBuckets.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    searchBuckets.set(userId, recent);
    return true;
  }
  recent.push(now);
  searchBuckets.set(userId, recent);
  return false;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please log in to search Google Places." },
        { status: 401 }
      );
    }

    if (isRateLimited(user.id)) {
      return NextResponse.json(
        { error: "Too many searches. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const { query } = await request.json();
    const apiKey = process.env.GOOGLE_MAPS_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "GOOGLE_MAPS_API_KEY is missing in .env.local" },
        { status: 500 }
      );
    }

    if (!query || String(query).trim().length < 2) {
      return NextResponse.json({ places: [] });
    }

    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.rating,places.userRatingCount,places.priceLevel,places.primaryTypeDisplayName,places.photos",
      },
      body: JSON.stringify({
        textQuery: `${String(query).trim()} Puerto Rico`,
        maxResultCount: 6,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Google Places API error: ${res.status}`, details: errText },
        { status: res.status }
      );
    }

    const data = await res.json();
    const places = (data.places ?? []).map((p: Record<string, unknown>) => {
      const displayName = p.displayName as { text?: string } | undefined;
      const location = p.location as { latitude?: number; longitude?: number } | undefined;
      const primaryType = p.primaryTypeDisplayName as { text?: string } | undefined;
      const photos = p.photos as { name?: string }[] | undefined;
      const photoUrls = (photos ?? [])
        .slice(0, 6)
        .map((ph) => ph.name)
        .filter((name): name is string => Boolean(name))
        .map((name) => `/api/places/photo?name=${encodeURIComponent(name)}`);

      return {
        google_place_id: p.id ?? null,
        name: displayName?.text ?? "",
        address: (p.formattedAddress as string) ?? "",
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        phone: (p.nationalPhoneNumber as string) ?? "",
        website: (p.websiteUri as string) ?? "",
        google_maps_url: (p.googleMapsUri as string) ?? "",
        google_rating: typeof p.rating === "number" ? p.rating : null,
        google_review_count:
          typeof p.userRatingCount === "number" ? p.userRatingCount : null,
        price_range: PRICE_MAP[String(p.priceLevel ?? "")] ?? 2,
        primary_cuisine: primaryType?.text ?? "",
        main_photo_url: photoUrls[0] ?? "",
        photo_urls: photoUrls,
      };
    });

    return NextResponse.json({ places });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to search places" },
      { status: 500 }
    );
  }
}