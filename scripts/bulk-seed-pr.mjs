import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GOOGLE_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GOOGLE_API_KEY) {
  console.error("Missing env vars in .env.local");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const CATEGORIES = [
  "best restaurants",
  "panaderia bakery",
  "coffee shop cafe",
  "seafood mariscos",
  "pizza burgers",
  "food truck chinchorro bar",
];

const PRICE_MAP = {
  PRICE_LEVEL_FREE: 1,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

function makeSlug(name, placeId) {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = placeId
    ? placeId.slice(-6).toLowerCase()
    : Math.floor(Math.random() * 9000 + 1000);
  return `${base}-${suffix}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function searchPlaces(textQuery) {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": GOOGLE_API_KEY,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.rating,places.userRatingCount,places.priceLevel,places.primaryTypeDisplayName,places.photos",
    },
    body: JSON.stringify({
      textQuery,
      maxResultCount: 20,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Google API ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.places ?? [];
}

async function run() {
  const { data: municipalities } = await supabase
    .from("municipalities")
    .select("id, name")
    .order("name");

  // Fetch ALL existing google_place_ids in 1,000-row batches
  const seenPlaceIds = new Set();
  let from = 0;
  while (true) {
    const { data } = await supabase
      .from("restaurants")
      .select("google_place_id")
      .not("google_place_id", "is", null)
      .range(from, from + 999);
    if (!data || data.length === 0) break;
    for (const r of data) seenPlaceIds.add(r.google_place_id);
    if (data.length < 1000) break;
    from += 1000;
  }

  console.log(`Loaded ${seenPlaceIds.size} existing places. Starting expanded seed...\n`);

  let totalInserted = 0;

  for (const town of municipalities ?? []) {
    for (const category of CATEGORIES) {
      try {
        const places = await searchPlaces(`${category} in ${town.name}, Puerto Rico`);
        const toInsert = [];

        for (const p of places) {
          if (!p.id || seenPlaceIds.has(p.id)) continue;
          seenPlaceIds.add(p.id);

          const name = p.displayName?.text?.trim();
          const address = p.formattedAddress?.trim();
          if (!name || !address) continue;

          const firstPhoto = p.photos?.[0]?.name;
          toInsert.push({
            name,
            slug: makeSlug(name, p.id),
            municipality_id: town.id,
            address,
            primary_cuisine: p.primaryTypeDisplayName?.text ?? "Restaurant",
            price_range: PRICE_MAP[p.priceLevel] ?? 2,
            phone: p.nationalPhoneNumber ?? null,
            website: p.websiteUri ?? null,
            google_maps_url: p.googleMapsUri ?? null,
            google_place_id: p.id,
            main_photo_url: firstPhoto
              ? `/api/places/photo?name=${encodeURIComponent(firstPhoto)}`
              : null,
            latitude: p.location?.latitude ?? null,
            longitude: p.location?.longitude ?? null,
            google_rating: typeof p.rating === "number" ? p.rating : null,
            google_review_count: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
            is_local_business: true,
            is_approved: true,
          });
        }

        if (toInsert.length > 0) {
          const { error } = await supabase.from("restaurants").insert(toInsert);
          if (!error) {
            totalInserted += toInsert.length;
            console.log(`  [+] ${town.name} (${category}): +${toInsert.length}`);
          }
        }
      } catch (err) {
        console.error(`  [FAIL] ${town.name} (${category}): ${err.message}`);
      }

      await sleep(250);
    }
  }

  console.log(`\nDone! Added ${totalInserted} new restaurants.`);
}

run();