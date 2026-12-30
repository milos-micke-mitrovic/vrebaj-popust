// Targeted deal alerts: what a subscriber asked for, and which new deals match it.
// Precision beats recall — a deal is only sent when its gender, category AND size are
// known and match, so nobody gets "socks -90%" or the wrong gender/size.

import { CATEGORY_PATH_NAMES, CLOTHING_SIZES, SHOE_SIZES } from "./display-constants";

export type PushGender = "muski" | "zenski" | "deciji";

export interface PushPrefs {
  gender: PushGender;
  categories: string[];            // category paths, e.g. "obuca/patike"
  sizes: Record<string, string[]>; // per category, e.g. { "odeca/majice": ["XL"], "odeca/trenerke": ["L"] }
  minDiscount: number;             // 50 | 60 | 70
}

// Categories offered in the alert form (the ones people actually shop for).
export const PUSH_CATEGORIES = [
  "obuca/patike", "obuca/cipele", "obuca/cizme", "obuca/kopacke", "obuca/papuce", "obuca/sandale",
  "odeca/jakne", "odeca/duksevi", "odeca/trenerke", "odeca/majice", "odeca/sortevi",
  "odeca/helanke", "odeca/pantalone", "odeca/kupaci",
  "oprema/torbe", "oprema/kape", "oprema/rukavice",
] as const;

export const PUSH_DISCOUNTS = [50, 60, 70] as const;

/** Sizes offered for a category, or null when it has none (bags, caps, gloves). */
export function sizeOptions(category: string): readonly string[] | null {
  if (category.startsWith("obuca/")) return SHOE_SIZES;
  if (category.startsWith("odeca/")) return CLOTHING_SIZES;
  return null;
}

/** Validate untrusted input (API body / stored JSON) into PushPrefs, or null. */
export function parsePushPrefs(raw: unknown): PushPrefs | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const pick = (v: unknown, allowed: readonly string[]) =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && allowed.includes(x)))] : [];

  const gender = r.gender;
  if (gender !== "muski" && gender !== "zenski" && gender !== "deciji") return null;
  const categories = pick(r.categories, PUSH_CATEGORIES);
  if (categories.length === 0) return null;
  const rawSizes = (r.sizes && typeof r.sizes === "object" ? r.sizes : {}) as Record<string, unknown>;
  const sizes: Record<string, string[]> = {};
  for (const c of categories) {
    const options = sizeOptions(c);
    if (!options) continue;
    // Older saved prefs have one shoe and one clothing size list for all categories.
    const picked = pick(rawSizes[c] ?? (c.startsWith("obuca/") ? r.shoeSizes : r.clothingSizes), options);
    // Sized categories need a size, otherwise we'd alert about sizes they can't wear.
    if (picked.length === 0) return null;
    sizes[c] = picked;
  }
  const minDiscount = PUSH_DISCOUNTS.includes(r.minDiscount as 50) ? (r.minDiscount as number) : 50;

  return { gender, categories, sizes, minDiscount };
}

export interface PushDeal {
  id: string;
  name: string;
  brand: string | null;
  discountPercent: number;
  salePrice: number;
  gender: string;
  categories: string[];
  sizes: string[];
}

// Stores spell the same size differently; compare on one form.
const canonSize = (s: string) => {
  const u = s.trim().toUpperCase();
  return u === "XXL" ? "2XL" : u === "XXXL" ? "3XL" : u;
};
const overlaps = (a: string[], b: string[]) => {
  const set = new Set(a.map(canonSize));
  return b.some((x) => set.has(canonSize(x)));
};

export function dealMatches(deal: PushDeal, prefs: PushPrefs): boolean {
  if (deal.discountPercent < prefs.minDiscount) return false;
  // Exact gender only: "unisex" is also the default for "unknown", so it can't be trusted.
  if (deal.gender !== prefs.gender) return false;
  return deal.categories.some(
    (c) => prefs.categories.includes(c) && (!sizeOptions(c) || overlaps(deal.sizes, prefs.sizes[c] ?? [])),
  );
}

/** /ponude link that opens the grid pre-filtered to the subscriber's preferences. */
export function prefsToUrl(prefs: PushPrefs): string {
  const q = new URLSearchParams({ genders: prefs.gender, catPaths: prefs.categories.join(",") });
  // Stores write both "XXL" and "2XL"; include both spellings so the grid finds them.
  const alias: Record<string, string> = { "2XL": "XXL", "3XL": "XXXL" };
  const sizes = [...new Set(Object.values(prefs.sizes).flat().flatMap((s) => (alias[s] ? [s, alias[s]] : [s])))];
  if (sizes.length > 0) q.set("sizes", sizes.join(","));
  if (prefs.minDiscount > 50) q.set("minDiscount", String(prefs.minDiscount));
  q.set("sort", "newest");
  return `/ponude?${q.toString().replace(/%2C/g, ",").replace(/%2F/g, "/")}`;
}

const formatRsd = (n: number) => `${Math.round(n).toLocaleString("sr-RS")} RSD`;

/** One notification summarizing the matches (best discount first). */
export function buildNotification(matches: PushDeal[], prefs: PushPrefs) {
  const sorted = [...matches].sort((a, b) => b.discountPercent - a.discountPercent);
  const top = sorted[0];
  const label = [top.brand && !top.name.toUpperCase().startsWith(top.brand.toUpperCase()) ? top.brand : null, top.name]
    .filter(Boolean)
    .join(" ");
  const n = sorted.length;
  const title = n === 1 ? "Novi popust za tebe" : `${n} ${n < 5 ? "nova popusta" : "novih popusta"} za tebe`;
  const more = n > 1 ? ` i još ${n - 1}` : "";
  return {
    title,
    body: `${label} −${top.discountPercent}% · ${formatRsd(top.salePrice)}${more}`,
    url: n === 1 ? `/ponuda/${top.id}` : prefsToUrl(prefs),
  };
}

/** Saved prefs as short badge labels, e.g. ["Muškarci", "Patike 45", "Majice XL", "Popust 70%+"]. */
export function prefLabels(prefs: PushPrefs): string[] {
  return [
    { muski: "Muškarci", zenski: "Žene", deciji: "Deca" }[prefs.gender],
    ...prefs.categories.map((c) => [CATEGORY_PATH_NAMES[c] ?? c, prefs.sizes[c]?.join(", ")].filter(Boolean).join(" ")),
    `Popust ${prefs.minDiscount}%+`,
  ];
}
