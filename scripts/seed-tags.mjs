import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const DRY_RUN = process.argv.includes("--dry-run");
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

function normalize(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function slugify(name) {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Canonical tag definitions (slug -> display name)
const TAG_DEFS = [
  // Cuisines & Food Genres
  "Puerto Rican",
  "Caribbean",
  "Latin American",
  "Mexican",
  "Tacos",
  "Japanese",
  "Ramen",
  "Sushi",
  "Chinese",
  "Korean",
  "Asian",
  "Italian",
  "Pizza",
  "American",
  "Burgers",
  "BBQ",
  "Seafood",
  "Steaks",
  "Chicken",
  "Wings",
  "Sandwiches",
  "Tapas",
  "Spanish",
  "Cuban",
  "Dominican",
  "Colombian",
  "Venezuelan",
  "Peruvian",
  "Argentinian",
  "Mediterranean",
  "French",
  "Greek",
  "German",
  "Vegan",
  "Vegetarian",
  "Healthy",
  "Soup",
  "Deli",
  "Fusion",
  // Venue / Food Types
  "Bakery",
  "Coffee",
  "Cafe",
  "Brunch",
  "Breakfast",
  "Lunch",
  "Dinner",
  "Desserts",
  "Ice Cream",
  "Pastries",
  "Fast Food",
  "Food Truck",
  "Bar & Grill",
  "Bar",
  "Cocktails",
  "Sports Bar",
  "Brewery",
  "Wine Bar",
  "Gastropub",
  "Bistro",
  "Fine Dining",
  "Cafeteria",
  "Kiosk",
  "Chinchorro",
  "Street Food",
  "Casual",
  // Service & Vibes (matches existing seed tags too)
  "Cheap Eats",
  "Luxury",
  "Family Friendly",
  "Takeout",
  "Delivery",
  "Drive-Through",
  "Late Night",
  "Buffet",
  "All You Can Eat",
  "Outdoor Seating",
  "Ocean View",
  "Live Music",
  "Pet Friendly",
  "Romantic",
  "Hidden Gem",
];

// Exact / substring rules mapped from normalized primary_cuisine
const CUISINE_TAG_MAP = [
  { test: /\bpuerto rican\b/, tags: ["Puerto Rican", "Caribbean"] },
  { test: /\bcaribbean\b/, tags: ["Caribbean"] },
  { test: /\bmexican\b/, tags: ["Mexican", "Tacos"] },
  { test: /\btex-mex\b/, tags: ["Mexican", "Tacos"] },
  { test: /\btaco\b/, tags: ["Tacos", "Mexican"] },
  { test: /\bramen\b/, tags: ["Ramen", "Japanese", "Asian"] },
  { test: /\bjapanese\b/, tags: ["Japanese", "Asian"] },
  { test: /\bsushi\b/, tags: ["Sushi", "Japanese", "Asian"] },
  { test: /\bchinese\b/, tags: ["Chinese", "Asian"] },
  { test: /\bkorean\b/, tags: ["Korean", "Asian"] },
  { test: /\basian fusion\b/, tags: ["Asian", "Fusion"] },
  { test: /\basian\b/, tags: ["Asian"] },
  { test: /\bitalian\b/, tags: ["Italian"] },
  { test: /\bpizza delivery\b/, tags: ["Pizza", "Italian", "Delivery", "Takeout"] },
  { test: /\bpizza\b/, tags: ["Pizza", "Italian"] },
  { test: /\bamerican\b/, tags: ["American"] },
  { test: /\bhamburger\b/, tags: ["Burgers", "American"] },
  { test: /\bbarbecue\b|\bbbq\b/, tags: ["BBQ"] },
  { test: /\bseafood\b|\bfish & chips\b/, tags: ["Seafood"] },
  { test: /\bsteak house\b/, tags: ["Steaks", "Dinner"] },
  { test: /\bchicken wings\b/, tags: ["Wings", "Chicken"] },
  { test: /\bchicken\b/, tags: ["Chicken"] },
  { test: /\bsandwich\b/, tags: ["Sandwiches"] },
  { test: /\btapas\b/, tags: ["Tapas", "Spanish"] },
  { test: /\bspanish\b/, tags: ["Spanish"] },
  { test: /\bcuban\b/, tags: ["Cuban", "Caribbean"] },
  { test: /\bdominican\b/, tags: ["Dominican", "Caribbean"] },
  { test: /\bcolombian\b/, tags: ["Colombian", "Latin American"] },
  { test: /\bvenezuelan\b/, tags: ["Venezuelan", "Latin American"] },
  { test: /\bperuvian\b/, tags: ["Peruvian", "Latin American"] },
  { test: /\bargentinian\b/, tags: ["Argentinian", "Latin American", "Steaks"] },
  { test: /\blatin american\b/, tags: ["Latin American"] },
  { test: /\bchilean\b/, tags: ["Latin American"] },
  { test: /\bmediterranean\b|\bkebab\b/, tags: ["Mediterranean"] },
  { test: /\bfrench\b/, tags: ["French"] },
  { test: /\bgreek\b/, tags: ["Greek", "Mediterranean"] },
  { test: /\bgerman\b/, tags: ["German"] },
  { test: /\bcajun\b/, tags: ["American"] },
  { test: /\bfilipino\b/, tags: ["Asian"] },
  { test: /\bvegan\b/, tags: ["Vegan", "Vegetarian", "Healthy"] },
  { test: /\bvegetarian\b/, tags: ["Vegetarian", "Healthy"] },
  { test: /\bsoup\b/, tags: ["Soup"] },
  { test: /\bdeli\b/, tags: ["Deli", "Sandwiches"] },
  { test: /\bfusion\b/, tags: ["Fusion"] },
  { test: /\bbakery\b|\bpastry\b/, tags: ["Bakery", "Pastries", "Breakfast"] },
  { test: /\bcake\b|\bconfectionery\b/, tags: ["Desserts", "Bakery"] },
  { test: /\bdonut\b/, tags: ["Bakery", "Desserts", "Breakfast"] },
  { test: /\bice cream\b/, tags: ["Ice Cream", "Desserts"] },
  { test: /\bdessert\b/, tags: ["Desserts"] },
  { test: /\bcoffee\b/, tags: ["Coffee", "Cafe"] },
  { test: /\bdog cafe\b/, tags: ["Cafe", "Coffee", "Pet Friendly"] },
  { test: /\binternet cafe\b/, tags: ["Cafe", "Coffee"] },
  { test: /\bcafe\b/, tags: ["Cafe", "Coffee"] },
  { test: /\bjuice\b/, tags: ["Healthy", "Desserts"] },
  { test: /\bbrunch\b/, tags: ["Brunch", "Breakfast"] },
  { test: /\bbreakfast\b/, tags: ["Breakfast", "Brunch"] },
  { test: /\bfast food\b/, tags: ["Fast Food", "Takeout"] },
  { test: /\btakeout\b|\bdelivery\b/, tags: ["Takeout"] },
  { test: /\bsports bar\b/, tags: ["Sports Bar", "Bar"] },
  { test: /\bbar & grill\b/, tags: ["Bar & Grill", "Casual"] },
  { test: /\bcocktail bar\b/, tags: ["Cocktails", "Bar"] },
  { test: /\bwine bar\b|\bwinery\b|\bvineyard\b/, tags: ["Wine Bar", "Bar"] },
  { test: /\bbrewery\b|\bbrewpub\b|\bbeer garden\b/, tags: ["Brewery", "Bar"] },
  { test: /\bgastropub\b/, tags: ["Gastropub", "Bar"] },
  { test: /\bnight club\b/, tags: ["Bar", "Late Night"] },
  { test: /\bbar\b/, tags: ["Bar"] },
  { test: /\bbistro\b/, tags: ["Bistro", "Casual"] },
  { test: /\bfine dining\b/, tags: ["Fine Dining", "Luxury"] },
  { test: /\bfamily restaurant\b/, tags: ["Family Friendly", "Casual"] },
  { test: /\bcafeteria\b/, tags: ["Cafeteria", "Lunch"] },
  { test: /\bsnack bar\b/, tags: ["Street Food", "Casual"] },
  { test: /\bhot dog\b/, tags: ["Street Food", "Fast Food"] },
  { test: /\bbuffet\b/, tags: ["Buffet"] },
  { test: /\bfood court\b/, tags: ["Casual", "Lunch"] },
  { test: /\bwestern restaurant\b/, tags: ["American", "Casual"] },
  { test: /\beuropean restaurant\b/, tags: ["Casual"] },
];

// Keyword rules applied to normalized `${name} ${description}` with strict word boundaries
const NAME_DESC_RULES = [
  { test: /\bramen\b|\budon\b|\bsoba\b|\bpho\b|\bnoodles?\b/, tags: ["Ramen", "Asian"] },
  { test: /\bizakaya\b/, tags: ["Japanese", "Ramen", "Asian"] },
  { test: /\bsushi\b|\bsashimi\b|\bmaki\b|\bhibachi\b|\bteriyaki\b|\bbento\b|\bomakase\b|\bpoke\b/, tags: ["Sushi", "Japanese", "Asian"] },
  { test: /\bjapanese\b|\bjapones\b/, tags: ["Japanese", "Asian"] },
  { test: /\btacos?\b|\btaqueria\b|\bbirria\b/, tags: ["Tacos", "Mexican"] },
  { test: /\bburritos?\b|\bquesadillas?\b|\bfajitas?\b|\btex[- ]?mex\b|\bmexican[oa]?\b|\bmexico\b|\bchilaquil/, tags: ["Mexican", "Tacos"] },
  { test: /\bpizza\b|\bpizzeria\b|\bcalzone\b|\bflatbread\b|\bforno\b/, tags: ["Pizza", "Italian"] },
  { test: /\bpasta\b|\brisotto\b|\blasagna\b|\btrattoria\b|\bristorante\b|\bosteria\b|\bitalian[oa]?\b/, tags: ["Italian"] },
  { test: /\bburgers?\b|\bhamburgues|\bsmash\b/, tags: ["Burgers", "American"] },
  { test: /\bseafood\b|\bmariscos?\b|\bmarisqueria\b|\bpescad|\bceviche\b|\blobster\b|\blangost|\bchillo\b|\bpulpo\b|\bshrimp\b|\bcamaron|\bostion|\bfish\b|\bcrab\b/, tags: ["Seafood"] },
  { test: /\bbbq\b|\bbarbecue\b|\bsmokehouse\b|\bsmoked\b|\basado\b|\bcostillas?\b|\bribs\b|\bparrilla\b|\bal carbon\b|\bbrasa\b|\bgrill\b/, tags: ["BBQ"] },
  { test: /\blechon\b|\blechonera\b/, tags: ["Puerto Rican", "BBQ"] },
  { test: /\bmofongo\b|\bcrioll[oa]\b|\bboricua\b|\bfonda\b|\btoston|\balcapurria|\bpastelon\b|\bchicharron|\bguavate\b|\bjibar/, tags: ["Puerto Rican", "Caribbean"] },
  { test: /\bchinchorr|\bkiosko?\b|\bkiosk\b/, tags: ["Chinchorro", "Puerto Rican"] },
  { test: /\bfood ?truck\b/, tags: ["Food Truck", "Street Food"] },
  { test: /\bpanader|\breposter|\bbakery\b|\bbakehouse\b|\bpasteler|\bpastry\b|\bcroissant|\bpan\b/, tags: ["Bakery", "Pastries"] },
  { test: /\bdonuts?\b|\bdoughnuts?\b|\bcupcakes?\b|\bcakes?\b|\bbizcoch|\bcookies?\b|\bgalleta|\bdulce|\bsweets?\b/, tags: ["Desserts", "Bakery"] },
  { test: /\bcoffee\b|\bespresso\b|\blatte\b|\bmatcha\b|\broaster|\bbarista\b|\bcafe\b|\bcafeteria\b|\bcappucc|\bcolao\b/, tags: ["Coffee", "Cafe"] },
  { test: /\bbrunch\b/, tags: ["Brunch", "Breakfast"] },
  { test: /\bbreakfast\b|\bdesayun|\bpancakes?\b|\bwaffles?\b|\bcrepes?\b|\bbagels?\b/, tags: ["Breakfast", "Brunch"] },
  { test: /\bice cream\b|\bhelad|\bgelato\b|\bpaleta|\bsorbet\b|\byogurt\b|\bfroyo\b|\bacai\b/, tags: ["Ice Cream", "Desserts"] },
  { test: /\bpostre|\bdessert/, tags: ["Desserts"] },
  { test: /\bwings?\b|\balitas\b/, tags: ["Wings", "Chicken"] },
  { test: /\bchicken\b|\bpollo\b/, tags: ["Chicken"] },
  { test: /\bsteaks?\b|\bsteakhouse\b|\bchurrasc|\bprime rib\b|\bribeye\b/, tags: ["Steaks"] },
  { test: /\bsandwich|\bpanini\b|\bdeli\b|\btripleta|\bcubano\b|\bsubs?\b/, tags: ["Sandwiches"] },
  { test: /\bchinos?\b|\bchina\b|\bchinese\b|\bwok\b|\bdim sum\b|\bpekin\b|\bdragon\b|\bpanda\b|\boriental\b|\bcanton/, tags: ["Chinese", "Asian"] },
  { test: /\bkorea|\bkorean\b|\bbibimbap\b|\bkimchi\b/, tags: ["Korean", "Asian"] },
  { test: /\bthai\b|\bvietnam|\basian\b|\bbao\b|\bdumpling/, tags: ["Asian"] },
  { test: /\bvegan\b|\bplant[- ]based\b/, tags: ["Vegan", "Healthy"] },
  { test: /\bvegetarian|\bveggie\b|\bsalad|\bensalad|\borganic\b|\bhealthy\b/, tags: ["Healthy", "Vegetarian"] },
  { test: /\barepa|\bvenezuel|\bcachapa/, tags: ["Venezuelan", "Latin American"] },
  { test: /\bcolombian|\bbandeja paisa\b/, tags: ["Colombian", "Latin American"] },
  { test: /\bperuv|\bperu\b/, tags: ["Peruvian", "Latin American"] },
  { test: /\bargentin|\bempanad/, tags: ["Latin American"] },
  { test: /\bdominican|\bquipes\b|\bmangu\b/, tags: ["Dominican", "Caribbean"] },
  { test: /\bcuban[oa]?\b|\bcuba\b/, tags: ["Cuban", "Caribbean"] },
  { test: /\btapas\b|\bpaella\b|\bspanish\b|\bespanol/, tags: ["Tapas", "Spanish"] },
  { test: /\bsports ?bar\b/, tags: ["Sports Bar", "Bar"] },
  { test: /\bbrew(?:ery|pub|ing)?\b|\bbeer\b|\bcervez|\btaphouse\b/, tags: ["Brewery", "Bar"] },
  { test: /\bcocktail|\blounge\b|\brooftop\b|\btiki\b|\bcantina\b|\bspeakeasy\b|\bbar\b|\bpub\b/, tags: ["Bar", "Cocktails"] },
  { test: /\bwine\b|\bvino\b|\bbodega\b/, tags: ["Wine Bar"] },
  { test: /\bpatio\b|\bterraz|\bterrace\b|\bplaza\b|\bgarden\b|\bjardin\b/, tags: ["Outdoor Seating"] },
  { test: /\bocean\b|\bbeach\b|\bplaya\b|\bbahia\b|\bwaterfront\b|\bharbor\b|\bfrente al mar\b|\borilla del mar\b/, tags: ["Ocean View"] },
  { test: /\bbistro\b/, tags: ["Bistro"] },
  { test: /\bfusion\b/, tags: ["Fusion"] },
  { test: /\bsoup\b|\bsopa\b|\basopao\b/, tags: ["Soup"] },
  { test: /\bbuffet\b/, tags: ["Buffet"] },
  { test: /\bexpress\b|\bdrive[- ]?thru\b/, tags: ["Fast Food", "Takeout"] },
];

// Prioritize cuisine/food-type tags first so the first 3 displayed on cards are most informative
const TAG_PRIORITY = new Map([
  ["Ramen", 1],
  ["Sushi", 2],
  ["Tacos", 3],
  ["Mexican", 4],
  ["Japanese", 5],
  ["Korean", 6],
  ["Chinese", 7],
  ["Asian", 8],
  ["Puerto Rican", 9],
  ["Seafood", 10],
  ["Pizza", 11],
  ["Burgers", 12],
  ["BBQ", 13],
  ["Italian", 14],
  ["Steaks", 15],
  ["Wings", 16],
  ["Chicken", 17],
  ["Sandwiches", 18],
  ["Brunch", 19],
  ["Breakfast", 20],
  ["Coffee", 21],
  ["Bakery", 22],
  ["Pastries", 23],
  ["Desserts", 24],
  ["Ice Cream", 25],
  ["Vegan", 26],
  ["Vegetarian", 27],
  ["Healthy", 28],
  ["Tapas", 29],
  ["Spanish", 30],
  ["Cuban", 31],
  ["Dominican", 32],
  ["Colombian", 33],
  ["Venezuelan", 34],
  ["Peruvian", 35],
  ["Argentinian", 36],
  ["Mediterranean", 37],
  ["French", 38],
  ["Greek", 39],
  ["German", 40],
  ["Caribbean", 41],
  ["Latin American", 42],
  ["American", 43],
  ["Fusion", 44],
  ["Soup", 45],
  ["Deli", 46],
  ["Chinchorro", 47],
  ["Food Truck", 48],
  ["Street Food", 49],
  ["Fast Food", 50],
  ["Sports Bar", 51],
  ["Brewery", 52],
  ["Wine Bar", 53],
  ["Cocktails", 54],
  ["Gastropub", 55],
  ["Bar & Grill", 56],
  ["Bar", 57],
  ["Cafe", 58],
  ["Cafeteria", 59],
  ["Bistro", 60],
  ["Fine Dining", 61],
  ["Buffet", 62],
  ["Casual", 70],
  ["Ocean View", 71],
  ["Outdoor Seating", 72],
  ["Family Friendly", 73],
  ["Pet Friendly", 74],
  ["Romantic", 75],
  ["Late Night", 76],
  ["Takeout", 77],
  ["Delivery", 78],
  ["Drive-Through", 79],
  ["Cheap Eats", 80],
  ["Luxury", 81],
  ["Lunch", 82],
  ["Dinner", 83],
  ["Hidden Gem", 90],
]);

function inferTags(r) {
  const tags = new Set();
  const cuisineNorm = normalize(r.primary_cuisine);
  const textNorm = normalize(`${r.name} ${r.description || ""}`);

  for (const rule of CUISINE_TAG_MAP) {
    if (rule.test.test(cuisineNorm)) {
      for (const t of rule.tags) tags.add(t);
    }
  }

  for (const rule of NAME_DESC_RULES) {
    if (rule.test.test(textNorm)) {
      for (const t of rule.tags) tags.add(t);
    }
  }

  // Delivery options
  if (Array.isArray(r.delivery_options)) {
    const dNorm = normalize(r.delivery_options.join(" "));
    if (dNorm.includes("takeout") || dNorm.includes("pickup")) tags.add("Takeout");
    if (dNorm.includes("delivery")) tags.add("Delivery");
    if (dNorm.includes("drive")) tags.add("Drive-Through");
    if (dNorm.includes("outdoor")) tags.add("Outdoor Seating");
  }

  // Price-based tags
  if (r.price_range === 1) tags.add("Cheap Eats");
  if (r.price_range === 4) tags.add("Luxury");

  // Ensure every single restaurant has at least 1 meaningful tag
  if (tags.size === 0) {
    if (r.is_local_business) {
      tags.add("Hidden Gem");
      tags.add("Casual");
    } else {
      tags.add("Casual");
    }
  }

  // Sort by priority and keep top 6 tags per restaurant so cards/DB stay tidy
  const sorted = [...tags].sort(
    (a, b) => (TAG_PRIORITY.get(a) ?? 99) - (TAG_PRIORITY.get(b) ?? 99)
  );
  return sorted.slice(0, 6);
}

async function run() {
  console.log(DRY_RUN ? "DRY RUN — no DB writes\n" : "Seeding tags for all restaurants...\n");

  // 1. Fetch all restaurants
  const restaurants = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from("restaurants")
      .select("id, name, primary_cuisine, description, price_range, delivery_options, is_local_business")
      .order("name")
      .range(from, from + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    restaurants.push(...data);
    if (data.length < 1000) break;
    from += 1000;
  }
  console.log(`Loaded ${restaurants.length} restaurants.`);

  // 2. Compute tags
  const assignments = restaurants.map((r) => ({
    id: r.id,
    name: r.name,
    primary_cuisine: r.primary_cuisine,
    tags: inferTags(r),
  }));

  const tagCounts = new Map();
  let untagged = 0;
  for (const a of assignments) {
    if (a.tags.length === 0) untagged++;
    for (const t of a.tags) {
      tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }

  console.log(`Untagged restaurants: ${untagged}`);
  console.log(`Distinct tags used: ${tagCounts.size}`);
  console.log("Tag breakdown (top 40):");
  for (const [tag, count] of [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)) {
    console.log(`  ${tag.padEnd(20)} ${count}`);
  }

  // Spot-check samples
  const spotChecks = ["Alba Brunch", "Senpai Ramen", "Kumo Rooftop", "Zaco's Tacos", "The Black Moon"];
  console.log("\nSpot checks:");
  for (const name of spotChecks) {
    const match = assignments.find((a) => a.name.toLowerCase().includes(name.toLowerCase()));
    if (match) {
      console.log(`  ${match.name} [${match.primary_cuisine}] -> ${match.tags.join(", ")}`);
    }
  }

  if (DRY_RUN) return;

  // 3. Upsert all tags into public.tags
  const tagRows = TAG_DEFS.map((name) => ({ name, slug: slugify(name) }));
  const { error: tagErr } = await supabase
    .from("tags")
    .upsert(tagRows, { onConflict: "slug" });
  if (tagErr) throw tagErr;

  const { data: allDbTags, error: fetchTagErr } = await supabase
    .from("tags")
    .select("id, name, slug");
  if (fetchTagErr) throw fetchTagErr;

  const tagIdByName = new Map();
  for (const t of allDbTags) {
    tagIdByName.set(t.name, t.id);
    tagIdByName.set(t.slug, t.id);
  }

  // 4. Build restaurant_tags join rows
  const joinRows = [];
  for (const a of assignments) {
    for (const tagName of a.tags) {
      const tagId = tagIdByName.get(tagName) ?? tagIdByName.get(slugify(tagName));
      if (!tagId) {
        console.warn(`Missing tag ID for "${tagName}"`);
        continue;
      }
      joinRows.push({ restaurant_id: a.id, tag_id: tagId });
    }
  }

  console.log(`\nUpserting ${joinRows.length} restaurant_tags rows in batches...`);

  // Batch upsert in chunks of 500
  const BATCH = 500;
  let done = 0;
  for (let i = 0; i < joinRows.length; i += BATCH) {
    const chunk = joinRows.slice(i, i + BATCH);
    const { error } = await supabase
      .from("restaurant_tags")
      .upsert(chunk, { onConflict: "restaurant_id,tag_id", ignoreDuplicates: true });
    if (error) {
      console.error(`Batch ${i}-${i + chunk.length} failed:`, error.message);
      throw error;
    }
    done += chunk.length;
    if (done % 2500 === 0 || done === joinRows.length) {
      console.log(`  Progress: ${done}/${joinRows.length}`);
    }
  }

  console.log("\nDone! All restaurants are now tagged.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
