import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GOOGLE_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !GOOGLE_API_KEY) {
  console.error("Missing env vars in .env.local");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_PHOTOS_PER_PLACE = 6;

async function run() {
  const { data: municipalities } = await supabase
    .from("municipalities")
    .select("id, name")
    .order("name");

  // Map google_place_id -> restaurant.id
  const placeToId = new Map();
  let from = 0;
  while (true) {
    const { data } = await supabase
      .from("restaurants")
      .select("id, google_place_id")
      .not("google_place_id", "is", null)
      .range(from, from + 999);
    if (!data || data.length === 0) break;
    for (const r of data) placeToId.set(r.google_place_id, r.id);
    if (data.length < 1000) break;
    from += 1000;
  }

  let totalInserted = 0;

  for (const town of municipalities ?? []) {
    try {
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": GOOGLE_API_KEY,
          "X-Goog-FieldMask": "places.id,places.photos",
        },
        body: JSON.stringify({
          textQuery: `best restaurants in ${town.name}, Puerto Rico`,
          maxResultCount: 20,
        }),
      });

      if (!res.ok) continue;
      const data = await res.json();
      const rows = [];

      for (const p of data.places ?? []) {
        const restaurantId = placeToId.get(p.id);
        if (!restaurantId || !p.photos?.length) continue;

        const photos = p.photos.slice(0, MAX_PHOTOS_PER_PLACE);
        photos.forEach((ph, idx) => {
          if (!ph.name) return;
          rows.push({
            restaurant_id: restaurantId,
            url: `/api/places/photo?name=${encodeURIComponent(ph.name)}`,
            is_primary: idx === 0,
          });
        });
      }

      if (rows.length > 0) {
        const { error } = await supabase.from("restaurant_photos").insert(rows);
        if (error) {
          console.error(`  [ERROR] ${town.name}: ${error.message}`);
        } else {
          totalInserted += rows.length;
          console.log(`  [+] ${town.name}: added ${rows.length} gallery photos`);
        }
      }
    } catch (err) {
      console.error(`  [FAIL] ${town.name}: ${err.message}`);
    }

    await sleep(300);
  }

  console.log(`\nDone! Inserted ${totalInserted} gallery photos.`);
}

run();