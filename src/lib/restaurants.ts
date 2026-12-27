import type { Municipality, Restaurant } from "@/types/database";

export function formatPriceRange(price: number | null | undefined): string {
  if (!price) return "—";
  return "$".repeat(Math.min(Math.max(price, 1), 4));
}

export function getStatusBadge(status: Restaurant["status"]) {
  switch (status) {
    case "open":
      return { label: "Open", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" };
    case "temporarily_closed":
      return { label: "Temp. Closed", className: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" };
    case "permanently_closed":
      return { label: "Closed", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" };
    default:
      return { label: "Unverified", className: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300" };
  }
}

export function getWeightedRatingScore(
  rating: number | null | undefined,
  reviewCount: number | null | undefined,
  { priorMean, minReviews }: { priorMean: number; minReviews: number }
): number {
  if (!rating || rating <= 0) return 0;
  const count = Math.max(0, reviewCount ?? 0);
  if (count === 0) return (rating + minReviews * priorMean) / (1 + minReviews);
  return (count * rating + minReviews * priorMean) / (count + minReviews);
}

/**
 * Ranks Google ratings using a Bayesian weighted average (C = 3.8, m = 100)
 * so restaurants with many positive reviews beat low-volume 5-star listings
 * (e.g. 4.5★ with 200 reviews -> 4.27 vs 5.0★ with 20 reviews -> 4.00).
 */
export function compareByGoogleRating(a: Restaurant, b: Restaurant): number {
  const params = { priorMean: 3.8, minReviews: 100 };
  const scoreDiff =
    getWeightedRatingScore(b.google_rating, b.google_review_count, params) -
    getWeightedRatingScore(a.google_rating, a.google_review_count, params);
  if (scoreDiff !== 0) return scoreDiff;

  const countDiff = (b.google_review_count ?? 0) - (a.google_review_count ?? 0);
  if (countDiff !== 0) return countDiff;

  return (b.google_rating ?? 0) - (a.google_rating ?? 0);
}

/**
 * Ranks ComePR ratings using a Bayesian weighted average (C = 3.5, m = 25)
 * tuned for community review volume while rewarding high-volume positive places.
 */
export function compareByComeprRating(a: Restaurant, b: Restaurant): number {
  const params = { priorMean: 3.5, minReviews: 25 };
  const scoreDiff =
    getWeightedRatingScore(b.comepr_avg_rating, b.comepr_review_count, params) -
    getWeightedRatingScore(a.comepr_avg_rating, a.comepr_review_count, params);
  if (scoreDiff !== 0) return scoreDiff;

  const countDiff = (b.comepr_review_count ?? 0) - (a.comepr_review_count ?? 0);
  if (countDiff !== 0) return countDiff;

  return (b.comepr_avg_rating ?? 0) - (a.comepr_avg_rating ?? 0);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function normalizeSearchText(text: string | null | undefined): string {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

// Maps common food genre queries to closely related tag/cuisine terms so searches
// like "ramen" or "tacos" return exact hits first followed by relevant spots.
const FOOD_SEARCH_ALIASES: Record<string, string[]> = {
  ramen: ["ramen", "japanese", "sushi", "asian", "noodle", "udon", "pho"],
  noodle: ["ramen", "japanese", "asian", "chinese"],
  noodles: ["ramen", "japanese", "asian", "chinese"],
  sushi: ["sushi", "japanese", "asian", "ramen"],
  japanese: ["japanese", "sushi", "ramen", "asian"],
  taco: ["tacos", "mexican", "tex-mex", "burrito", "quesadilla"],
  tacos: ["tacos", "mexican", "tex-mex", "burrito", "quesadilla"],
  mexican: ["mexican", "tacos", "tex-mex", "burrito"],
  burrito: ["mexican", "tacos"],
  burritos: ["mexican", "tacos"],
  quesadilla: ["mexican", "tacos"],
  burger: ["burgers", "hamburger", "american"],
  burgers: ["burgers", "hamburger", "american"],
  pizza: ["pizza", "italian"],
  pasta: ["italian", "pizza"],
  italian: ["italian", "pizza"],
  seafood: ["seafood", "mariscos", "fish", "ceviche", "sushi"],
  mariscos: ["seafood", "fish", "ceviche"],
  fish: ["seafood"],
  coffee: ["coffee", "cafe", "cafeteria", "bakery", "brunch"],
  cafe: ["cafe", "coffee", "bakery", "brunch"],
  bakery: ["bakery", "pastries", "breakfast", "desserts"],
  panaderia: ["bakery", "pastries", "breakfast", "coffee"],
  breakfast: ["breakfast", "brunch", "bakery", "coffee"],
  desayuno: ["breakfast", "brunch", "bakery", "coffee"],
  brunch: ["brunch", "breakfast", "coffee", "bakery"],
  mofongo: ["puerto rican", "caribbean", "chinchorro", "seafood"],
  criollo: ["puerto rican", "caribbean", "chinchorro"],
  boricua: ["puerto rican", "caribbean", "chinchorro"],
  "puerto rican": ["puerto rican", "caribbean", "chinchorro"],
  bbq: ["bbq", "barbecue", "steaks", "puerto rican", "bar & grill"],
  barbecue: ["bbq", "steaks", "bar & grill"],
  lechon: ["puerto rican", "bbq"],
  chicken: ["chicken", "wings", "bbq"],
  pollo: ["chicken", "wings"],
  wings: ["wings", "chicken", "sports bar", "bar & grill"],
  alitas: ["wings", "chicken"],
  steak: ["steaks", "argentinian", "bbq"],
  steaks: ["steaks", "argentinian", "bbq"],
  sandwich: ["sandwiches", "deli", "bakery"],
  sandwiches: ["sandwiches", "deli"],
  dessert: ["desserts", "ice cream", "bakery", "pastries"],
  desserts: ["desserts", "ice cream", "bakery", "pastries"],
  "ice cream": ["ice cream", "desserts"],
  helado: ["ice cream", "desserts"],
  vegan: ["vegan", "vegetarian", "healthy"],
  vegetarian: ["vegetarian", "vegan", "healthy"],
  healthy: ["healthy", "vegan", "vegetarian"],
  bar: ["bar", "bar & grill", "cocktails", "sports bar", "brewery", "gastropub"],
  drinks: ["cocktails", "bar", "wine bar", "brewery"],
  cocktails: ["cocktails", "bar", "gastropub"],
  beer: ["brewery", "bar", "sports bar", "gastropub"],
  chinese: ["chinese", "asian"],
  korean: ["korean", "asian"],
  asian: ["asian", "japanese", "chinese", "korean", "sushi", "ramen"],
  cheap: ["cheap eats", "fast food", "street food"],
  fancy: ["fine dining", "luxury", "wine bar", "steaks"],
};

export interface PrecomputedSearchEntry {
  name: string;
  cuisine: string;
  tags: string[];
  municipality: string;
  combined: string;
}

export function buildSearchEntry(restaurant: Restaurant): PrecomputedSearchEntry {
  const name = normalizeSearchText(restaurant.name);
  const cuisine = normalizeSearchText(restaurant.primary_cuisine);
  const tags = (restaurant.tags ?? []).map(normalizeSearchText);
  const municipality = normalizeSearchText(restaurant.municipality?.name);
  const desc = normalizeSearchText(restaurant.description);
  const address = normalizeSearchText(restaurant.address);
  return {
    name,
    cuisine,
    tags,
    municipality,
    combined: [name, cuisine, ...tags, municipality, desc, address].filter(Boolean).join(" "),
  };
}

/**
 * Returns a relevance score for a restaurant against a search query:
 *   0 = no match
 *   1 = expanded food genre alias match
 *   2 = tag / cuisine / address / description match
 *   3 = name match
 */
export function getRestaurantSearchScore(
  entryOrRestaurant: PrecomputedSearchEntry | Restaurant,
  rawQuery: string
): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 1;

  const entry =
    "combined" in entryOrRestaurant
      ? entryOrRestaurant
      : buildSearchEntry(entryOrRestaurant);

  // Direct name match
  if (entry.name.includes(q)) return 3;

  // Direct tag, cuisine, town, description, or address match
  if (
    entry.tags.some((t) => t.includes(q)) ||
    entry.cuisine.includes(q) ||
    entry.municipality.includes(q) ||
    entry.combined.includes(q)
  ) {
    return 2;
  }

  // Multi-word direct match across combined fields
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((tok) => entry.combined.includes(tok))) {
    return 2;
  }

  // Expanded genre alias match (e.g. "ramen" -> Japanese/Sushi/Asian)
  const aliases = new Set<string>(FOOD_SEARCH_ALIASES[q] ?? []);
  for (const tok of tokens) {
    const tokAliases = FOOD_SEARCH_ALIASES[tok];
    if (tokAliases) tokAliases.forEach((a) => aliases.add(a));
  }

  if (aliases.size > 0) {
    for (const alias of aliases) {
      if (
        entry.tags.some((t) => t === alias || t.includes(alias)) ||
        entry.cuisine.includes(alias) ||
        entry.name.includes(alias)
      ) {
        return 1;
      }
    }
  }

  return 0;
}

export const NEARBY_RADIUS_MILES = 10;

export interface ParsedSearchQuery {
  raw: string;
  foodQuery: string;
  municipalityId: string;
  municipalityName: string;
  nearMe: boolean;
  price: string;
  sort: string;
  isNatural: boolean;
  labels: { type: "query" | "town" | "price" | "sort"; label: string }[];
}

const PRICE_LABEL_MAP: Record<string, string> = {
  "1": "$ Budget",
  "2": "$$ Moderate",
  "3": "$$$ Upscale",
  "4": "$$$$ Fine Dining",
};

/**
 * Parses natural-language queries like:
 *   "ramen in yauco"
 *   "pizza in san juan"
 *   "tacos en aguadilla"
 *   "best seafood in ponce"
 *   "cheap brunch in aguada"
 *   "pizza near me"
 *   "best places near me"
 */
export function parseNaturalLanguageQuery(
  rawQuery: string,
  municipalities: Municipality[]
): ParsedSearchQuery {
  const raw = rawQuery.trim();
  const base: ParsedSearchQuery = {
    raw,
    foodQuery: raw,
    municipalityId: "",
    municipalityName: "",
    nearMe: false,
    price: "",
    sort: "",
    isNatural: false,
    labels: [],
  };
  if (!raw) return base;

  let working = ` ${normalizeSearchText(raw)} `;
  // Collapse whitespace and punctuation (except $ for price symbols)
  working = ` ${working.replace(/[^a-z0-9$\s-]/g, " ").replace(/\s+/g, " ").trim()} `;

  let municipality: Municipality | null = null;
  let nearMe = false;
  let wantsBest = false;
  let price = "";
  let sort = "";
  let matchedIntent = false;

  // 1. Detect "near me" / "nearby" / "cerca de mi"
  if (/\b(near me|nearby|cerca de mi|around me|closest)\b/.test(working)) {
    nearMe = true;
    matchedIntent = true;
    working = working.replace(/\b(near me|nearby|cerca de mi|around me|closest)\b/g, " ");
  }

  // 2. Detect sort intent ("best", "top rated", "highest rated", "mejores", "mejor")
  if (/\b(top[- ]?rated|highest[- ]?rated|best|mejores?|mejor)\b/.test(working)) {
    wantsBest = true;
    matchedIntent = true;
    working = working.replace(/\b(top[- ]?rated|highest[- ]?rated|best|mejores?|mejor)\b/g, " ");
  }

  // "best places near me" -> filter by radius AND sort by highest rating;
  // "pizza near me" / "places near me" -> filter by radius AND sort by closest.
  if (wantsBest) {
    sort = "google_rating";
  } else if (nearMe) {
    sort = "closest";
  }

  // 3. Detect price intent ($ symbols or keywords)
  if (/(?:^|\s)\$\$\$\$(?=\s|$)|\b(fine dining|luxury|lujo)\b/.test(working)) {
    price = "4";
    matchedIntent = true;
    working = working
      .replace(/(?:^|\s)\$\$\$\$(?=\s|$)/g, " ")
      .replace(/\b(luxury|lujo)\b/g, " ");
    // Keep "fine dining" in query only if nothing else remains
  } else if (/(?:^|\s)\$\$\$(?=\s|$)|\b(expensive|upscale|fancy|caro|cara|caros|caras)\b/.test(working)) {
    price = "3";
    matchedIntent = true;
    working = working
      .replace(/(?:^|\s)\$\$\$(?=\s|$)/g, " ")
      .replace(/\b(expensive|upscale|fancy|caro|cara|caros|caras)\b/g, " ");
  } else if (/(?:^|\s)\$\$(?=\s|$)|\b(moderate|mid[- ]?range)\b/.test(working)) {
    price = "2";
    matchedIntent = true;
    working = working
      .replace(/(?:^|\s)\$\$(?=\s|$)/g, " ")
      .replace(/\b(moderate|mid[- ]?range)\b/g, " ");
  } else if (
    /(?:^|\s)\$(?=\s|$)|\b(cheap|budget|inexpensive|affordable|barato|baratos|barata|baratas|economico|economica)\b/.test(
      working
    )
  ) {
    price = "1";
    matchedIntent = true;
    working = working
      .replace(/(?:^|\s)\$(?=\s|$)/g, " ")
      .replace(/\b(cheap|budget|inexpensive|affordable|barato|baratos|barata|baratas|economico|economica)\b/g, " ");
  }

  // 4. Match PR municipalities (longest names first so "san juan" beats shorter tokens)
  const sortedTowns = [...municipalities].sort((a, b) => b.name.length - a.name.length);
  for (const town of sortedTowns) {
    const tNorm = normalizeSearchText(town.name).replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
    if (!tNorm) continue;
    const escaped = tNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Prefer explicit preposition ("in yauco", "en san juan", "near rincon", "cerca de ponce")
    const prepRe = new RegExp(`\\b(?:in|en|near|cerca de|around|at|from|de)\\s+${escaped}\\b`);
    if (prepRe.test(working)) {
      municipality = town;
      matchedIntent = true;
      working = working.replace(prepRe, " ");
      break;
    }
  }

  // Fallback: match standalone town name (e.g. "san juan pizza" or "ponce seafood")
  // Only when there's more context or it's an exact town match
  if (!municipality) {
    for (const town of sortedTowns) {
      const tNorm = normalizeSearchText(town.name).replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
      if (!tNorm || tNorm.length < 4) continue;
      const escaped = tNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`\\b${escaped}\\b`);
      if (re.test(working)) {
        municipality = town;
        matchedIntent = true;
        working = working.replace(re, " ");
        break;
      }
    }
  }

  // 5. Clean up filler words only if we actually detected natural-language intent
  let foodQuery = raw;
  if (matchedIntent) {
    const cleaned = working
      .replace(
        /\b(show me|find me|looking for|where to eat|places? for|spots? for|find|show|good|great|restaurants?|restaurantes?|places?|spots?|food|comida|eat|in|en|near|around|cerca|de|for|para|with|con|and|y|the|a|an|me|to)\b/g,
        " "
      )
      .replace(/\s+/g, " ")
      .trim();
    foodQuery = cleaned;
  }

  const labels: ParsedSearchQuery["labels"] = [];
  if (foodQuery) labels.push({ type: "query", label: foodQuery });
  if (municipality) {
    labels.push({
      type: "town",
      label: `${municipality.name} + nearby (${NEARBY_RADIUS_MILES} mi)`,
    });
  } else if (nearMe) {
    labels.push({ type: "town", label: `Near me (${NEARBY_RADIUS_MILES} mi)` });
  }
  if (price) labels.push({ type: "price", label: PRICE_LABEL_MAP[price] ?? price });
  if (sort === "google_rating") labels.push({ type: "sort", label: "Highest Rated" });
  if (sort === "closest") labels.push({ type: "sort", label: "Closest" });

  return {
    raw,
    foodQuery,
    municipalityId: municipality ? String(municipality.id) : "",
    municipalityName: municipality ? municipality.name : "",
    nearMe,
    price,
    sort,
    isNatural: matchedIntent,
    labels,
  };
}