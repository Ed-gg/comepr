const USERNAME_FORMAT_REGEX = /^[a-z0-9_-]{3,30}$/;

const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "6": "g",
  "7": "t",
  "8": "b",
  "9": "g",
  "@": "a",
  "$": "s",
  "!": "i",
  "+": "t",
  "€": "e",
  "|": "l",
};

// Severe slurs and unambiguous profanity (English + Spanish / PR slang)
// Checked against BOTH tokenized words AND separator-stripped / de-leeted forms.
// Note: terms that commonly appear inside normal/food words (like "spic" in "spicy",
// "coon" in "raccoon", or "kkk") live in TOKEN_BLOCKLIST or explicit regex checks below
// so we never falsely block innocent usernames.
const SUBSTRING_BLOCKLIST = [
  // English severe slurs & profanity
  "nigger",
  "nigga",
  "wetback",
  "beaner",
  "faggot",
  "retard",
  "tranny",
  "shemale",
  "fuck",
  "motherfuck",
  "bullshit",
  "bitch",
  "cunt",
  "whore",
  "slut",
  "asshole",
  "bastard",
  "dickhead",
  "cocksuck",
  "pussy",
  "blowjob",
  "handjob",
  "jackoff",
  "jerkoff",
  "pornhub",
  "xvideos",
  "rapist",
  "pedophil",
  "nazis",
  "hitler",
  "incest",
  "molest",
  "killurself",
  "killyourself",
  // Spanish & PR profanity / slurs
  "cabron",
  "cagate",
  "carajo",
  "chingar",
  "chinguen",
  "cojones",
  "culero",
  "hijodeputa",
  "hijaputa",
  "hpta",
  "jodete",
  "jodido",
  "malparido",
  "mamabicho",
  "mamaguevo",
  "maricon",
  "mierda",
  "pendejo",
  "pendeja",
  "prostituta",
  "puneta",
  "putazo",
  "verga",
];

// Short / ambiguous terms checked as whole tokens (separated by _, -, ., or numbers)
// to avoid false positives like "spicy", "raccoon", "bacon", "class", "cassandra", "kevin".
const TOKEN_BLOCKLIST = new Set([
  "ass",
  "arse",
  "chink",
  "coon",
  "cum",
  "dick",
  "fag",
  "fuk",
  "fck",
  "fuq",
  "ho",
  "hoe",
  "jizz",
  "kike",
  "kkk",
  "kys",
  "marica",
  "nazi",
  "nig",
  "piss",
  "porn",
  "perra",
  "puta",
  "puto",
  "rape",
  "sex",
  "shit",
  "shat",
  "sht",
  "slag",
  "smut",
  "spic",
  "stfu",
  "tit",
  "tits",
  "twat",
  "wank",
  "anal",
  "anus",
  "cock",
  "caca",
  "crica",
  "bicho",
  "toto",
  "chocha",
  "zorra",
]);

const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "comepr",
  "comepr_admin",
  "moderator",
  "mod",
  "official",
  "staff",
  "support",
  "help",
  "system",
  "root",
  "owner",
  "founder",
  "team",
  "security",
]);

function normalizeLeet(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split("")
    .map((ch) => LEET_MAP[ch] ?? ch)
    .join("");
}

function collapseStretchedLetters(input: string): string {
  // Collapse runs of 3+ identical chars to 1 (e.g. "fuuuuck" -> "fuck"),
  // while leaving normal double letters intact (avoiding "kkk" -> "k" or "coon" -> "con").
  return input.replace(/(.)\1{2,}/g, "$1");
}

export function isOffensiveUsername(raw: string): boolean {
  const lower = normalizeLeet(raw);
  const compact = lower.replace(/[^a-z]/g, "");
  const compactDestretched = collapseStretchedLetters(compact);

  // 1. Check unambiguous slurs & profanity across separator-stripped & de-leeted strings
  //    Never collapse blocklist terms themselves (that caused "kkk" -> "k" false positives!).
  for (const term of SUBSTRING_BLOCKLIST) {
    const termNorm = normalizeLeet(term).replace(/[^a-z]/g, "");
    if (compact.includes(termNorm) || compactDestretched.includes(termNorm)) {
      return true;
    }
  }

  // 2. Catch explicit "kkk" (even with separators like "k_k_k") without affecting single/double "k"
  if (compact.includes("kkk")) {
    return true;
  }

  // 3. Check short/ambiguous tokens separated by _, -, digits, or camel boundaries
  const tokens = raw
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[\s._-]+/)
    .map((t) => normalizeLeet(t).replace(/[^a-z]/g, ""))
    .filter(Boolean);

  for (const token of tokens) {
    if (
      TOKEN_BLOCKLIST.has(token) ||
      TOKEN_BLOCKLIST.has(collapseStretchedLetters(token))
    ) {
      return true;
    }
  }

  return false;
}

export interface UsernameValidationResult {
  ok: boolean;
  username: string;
  error?: string;
}

export function validateUsername(
  raw: string,
  options?: { allowReserved?: boolean }
): UsernameValidationResult {
  const username = raw.trim().toLowerCase();

  if (username.length < 3 || username.length > 30) {
    return {
      ok: false,
      username,
      error: "Username must be between 3 and 30 characters.",
    };
  }

  if (!USERNAME_FORMAT_REGEX.test(username)) {
    return {
      ok: false,
      username,
      error: "Username can only contain letters, numbers, underscores (_), and hyphens (-).",
    };
  }

  if (!options?.allowReserved && RESERVED_USERNAMES.has(username)) {
    return {
      ok: false,
      username,
      error: "That username is reserved. Please choose another one.",
    };
  }

  if (isOffensiveUsername(username)) {
    return {
      ok: false,
      username,
      error: "That username isn't allowed. Please choose a respectful username.",
    };
  }

  return { ok: true, username };
}

// ============================================================
// Light Content Moderation (Reviews, Replies & Bios)
// Blocks hate/racial/homophobic/ableist slurs only.
// Everyday swear words (fuck, shit, damn, cabrón, etc.) are ALLOWED.
// ============================================================
const SLUR_SUBSTRING_LIST = [
  "nigger",
  "nigga",
  "wetback",
  "beaner",
  "faggot",
  "retard",
  "tranny",
  "shemale",
  "maricon",
];

const SLUR_TOKEN_SET = new Set([
  "chink",
  "coon",
  "fag",
  "kike",
  "kkk",
  "spic",
  "nig",
]);

export function containsSlur(raw: string): boolean {
  if (!raw || !raw.trim()) return false;

  const lower = normalizeLeet(raw);
  const compact = lower.replace(/[^a-z]/g, "");
  const compactDestretched = collapseStretchedLetters(compact);

  // 1. Check severe slurs across de-leeted, separator-stripped text (handles "f.a.g.g.o.t", "n1gg3r")
  for (const slur of SLUR_SUBSTRING_LIST) {
    if (compact.includes(slur) || compactDestretched.includes(slur)) {
      return true;
    }
  }

  // 2. Check standalone tokens (handles "spic", "coon", "kike", "kkk", "fag" without hitting "spicy", "raccoon", "kevin")
  const tokens = raw
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[^a-zA-Z0-9@$!+€|]+/)
    .map((t) => normalizeLeet(t).replace(/[^a-z]/g, ""))
    .filter(Boolean);

  for (const token of tokens) {
    if (SLUR_TOKEN_SET.has(token) || SLUR_TOKEN_SET.has(collapseStretchedLetters(token))) {
      return true;
    }
  }

  // Also catch explicit "k_k_k" / "k.k.k" style evasion
  if (/(?:^|[^a-z])k[\s._-]*k[\s._-]*k(?:[^a-z]|$)/i.test(raw)) {
    return true;
  }

  return false;
}

export function validateUserContent(
  raw: string,
  label: string,
  maxLength: number
): { ok: boolean; value: string; error?: string } {
  const value = raw.trim();
  if (value.length > maxLength) {
    return {
      ok: false,
      value,
      error: `${label} must be ${maxLength.toLocaleString()} characters or less.`,
    };
  }
  if (containsSlur(value)) {
    return {
      ok: false,
      value,
      error: `Your ${label.toLowerCase()} contains a slur that isn't allowed on ComePR.`,
    };
  }
  return { ok: true, value };
}
