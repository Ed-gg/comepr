export interface ThemePreset {
  id: string;
  name: string;
  season: string;
  description: string;
  brandHex: string;
  visitedHex: string;
  bannerSample?: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "classic",
    name: "ComePR Classic",
    season: "Default",
    description: "Warm Puerto Rican sunset orange paired with fresh emerald green.",
    brandHex: "#f25a19",
    visitedHex: "#10b981",
  },
  {
    id: "summer",
    name: "Summer Beach",
    season: "Summer",
    description: "Ocean turquoise and bright tropical amber for beach town dining.",
    brandHex: "#0891b2",
    visitedHex: "#059669",
    bannerSample: "Summer dining guide: best coastal seafood & chinchorros across PR!",
  },
  {
    id: "boricua",
    name: "Boricua Pride",
    season: "Cultural",
    description: "Inspired by the Puerto Rican flag — bold royal blue and vibrant red.",
    brandHex: "#1d4ed8",
    visitedHex: "#dc2626",
  },
  {
    id: "navidad",
    name: "Navidad en PR",
    season: "Holiday",
    description: "Festive crimson red and pine green for lechoneras & parrandas season.",
    brandHex: "#dc2626",
    visitedHex: "#15803d",
    bannerSample: "Felices Fiestas! Explore the best lechoneras & holiday eats in PR.",
  },
  {
    id: "autumn",
    name: "Autumn Harvest",
    season: "Fall",
    description: "Cozy spiced amber and warm olive tones for fall food adventures.",
    brandHex: "#c2410c",
    visitedHex: "#4d7c0f",
  },
  {
    id: "elyunque",
    name: "El Yunque",
    season: "Spring",
    description: "Lush rainforest emerald paired with sunlit botanical lime.",
    brandHex: "#059669",
    visitedHex: "#0d9488",
  },
  {
    id: "oldsanjuan",
    name: "Old San Juan",
    season: "Pastel",
    description: "Colonial terracotta rose and coastal teal inspired by Viejo San Juan.",
    brandHex: "#e11d48",
    visitedHex: "#0d9488",
  },
];

export const THEME_PRESET_MAP = new Map(THEME_PRESETS.map((p) => [p.id, p]));

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  return HEX_REGEX.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  ratio: number
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * ratio),
    Math.round(a[1] + (b[1] - a[1]) * ratio),
    Math.round(a[2] + (b[2] - a[2]) * ratio),
  ];
}

function toTriplet([r, g, b]: [number, number, number]): string {
  return `${r} ${g} ${b}`;
}

export function buildShadeScale(baseHex: string): Record<string, string> {
  const base = hexToRgb(normalizeHex(baseHex, "#f25a19"));
  const white: [number, number, number] = [255, 255, 255];
  const black: [number, number, number] = [15, 23, 42]; // slate-900 tint for natural dark shades

  return {
    50: toTriplet(mixRgb(base, white, 0.92)),
    100: toTriplet(mixRgb(base, white, 0.84)),
    200: toTriplet(mixRgb(base, white, 0.68)),
    300: toTriplet(mixRgb(base, white, 0.48)),
    400: toTriplet(mixRgb(base, white, 0.25)),
    500: toTriplet(base),
    600: toTriplet(mixRgb(base, black, 0.14)),
    700: toTriplet(mixRgb(base, black, 0.28)),
    800: toTriplet(mixRgb(base, black, 0.42)),
    900: toTriplet(mixRgb(base, black, 0.56)),
  };
}

export function resolveThemeColors(
  presetId: string,
  customBrandHex?: string | null,
  customVisitedHex?: string | null
): { brandHex: string; visitedHex: string; presetId: string } {
  if (presetId === "custom") {
    return {
      presetId: "custom",
      brandHex: normalizeHex(customBrandHex, "#f25a19"),
      visitedHex: normalizeHex(customVisitedHex, "#10b981"),
    };
  }
  const preset = THEME_PRESET_MAP.get(presetId) ?? THEME_PRESETS[0];
  return {
    presetId: preset.id,
    brandHex: preset.brandHex,
    visitedHex: preset.visitedHex,
  };
}

export function buildThemeCssVariables(brandHex: string, visitedHex: string): string {
  const brand = buildShadeScale(brandHex);
  const visited = buildShadeScale(visitedHex);

  const lines: string[] = [];
  for (const [shade, rgb] of Object.entries(brand)) {
    lines.push(`--brand-${shade}: ${rgb};`);
  }
  for (const [shade, rgb] of Object.entries(visited)) {
    lines.push(`--visited-${shade}: ${rgb};`);
  }

  return `:root { ${lines.join(" ")} }`;
}
