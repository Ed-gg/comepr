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

async function run() {
  const { data: municipalities } = await supabase
    .from("municipalities")
    .select("id, name")
    .order("name");

  let updated = 0;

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
      let townUpdated = 0;

      for (const p of data.places ?? []) {
        const photoName = p.photos?.[0]?.name;
        if (!p.id || !photoName) continue;

        const photoUrl = `/api/places/photo?name=${encodeURIComponent(photoName)}`;
        const { error } = await supabase
          .from("restaurants")
          .update({ main_photo_url: photoUrl })
          .eq("google_place_id", p.id)
          .is("main_photo_url", null);

        if (!error) {
          updated++;
          townUpdated++;
        }
      }

      console.log(`  [+] ${town.name}: updated ${townUpdated} photos`);
    } catch (err) {
      console.error(`  [FAIL] ${town.name}: ${err.message}`);
    }

    await sleep(300);
  }

  console.log(`\nDone! Backfilled photos for ${updated} restaurants.`);
}

run();