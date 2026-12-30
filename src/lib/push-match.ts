// Targeted deal alerts: what a subscriber asked for, and which new deals match it.
// Precision beats recall — a deal is only sent when its gender, category AND size are
// known and match, so nobody gets "socks -90%" or the wrong gender/size.

import { normalizeBrand } from "./brand-utils";
import { CLOTHING_SIZES, SHOE_SIZES } from "./display-constants";

export type PushGender = "muski" | "zenski" | "deciji";

/** One line of the subscriber's list: who it is for, one kind of item, its sizes and discount. */
export interface PushItem {
  gender: PushGender;
  category: string;    // category path, e.g. "obuca/patike"
  brands: string[];    // unified names, e.g. "NIKE"; empty = every brand
  sizes: string[];     // empty only for items without sizes (bags, caps, gloves)
  minDiscount: number; // 50 | 60 | 70
}

export interface PushPrefs {
  items: PushItem[];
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

const MAX_ITEMS = 30;

function parseItem(raw: unknown): PushItem | null {
  if (!raw || typeof raw !== "object") return null;
  const { gender, category, brands, sizes, minDiscount } = raw as Record<string, unknown>;
  if (gender !== "muski" && gender !== "zenski" && gender !== "deciji") return null;
  if (!PUSH_CATEGORIES.includes(category as (typeof PUSH_CATEGORIES)[number])) return null;
  const options = sizeOptions(category as string);
  const picked = options && Array.isArray(sizes) ? options.filter((s) => sizes.includes(s)) : [];
  // Sized items need a size, otherwise we'd alert about sizes they can't wear.
  if (options && picked.length === 0) return null;
  return {
    gender,
    category: category as string,
    brands: Array.isArray(brands)
      ? [...new Set(brands.slice(0, MAX_ITEMS).map((b) => (typeof b === "string" ? normalizeBrand(b.slice(0, 60)) : null)))].filter((b) => b !== null)
      : [],
    sizes: picked,
    minDiscount: PUSH_DISCOUNTS.includes(minDiscount as 50) ? (minDiscount as number) : 50,
  };
}

/** Validate untrusted input (API body / stored JSON) into PushPrefs, or null if nothing valid is left. */
export function parsePushPrefs(raw: unknown): PushPrefs | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  // Older saved prefs: one gender and discount for several categories, with shared sizes.
  const list = Array.isArray(r.items)
    ? r.items
    : Array.isArray(r.categories)
      ? r.categories.map((category) => ({
          gender: r.gender,
          category,
          sizes: String(category).startsWith("obuca/") ? r.shoeSizes : r.clothingSizes,
          minDiscount: r.minDiscount,
        }))
      : [];
  const items = list.slice(0, MAX_ITEMS).map(parseItem).filter((i) => i !== null);
  return items.length > 0 ? { items } : null;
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

function itemMatches(deal: PushDeal, item: PushItem): boolean {
  return (
    deal.discountPercent >= item.minDiscount &&
    // Exact gender only: "unisex" is also the default for "unknown", so it can't be trusted.
    deal.gender === item.gender &&
    deal.categories.includes(item.category) &&
    // Stores spell brands differently ("Nike", "NIKE"); compare the unified names.
    (item.brands.length === 0 || (!!deal.brand && item.brands.includes(normalizeBrand(deal.brand) ?? ""))) &&
    (!sizeOptions(item.category) || overlaps(deal.sizes, item.sizes))
  );
}

export const dealMatches = (deal: PushDeal, prefs: PushPrefs) => prefs.items.some((i) => itemMatches(deal, i));

/** /ponude link pre-filtered to these list items: exact for one, their combined filters for several. */
export function itemsToUrl(items: PushItem[]): string {
  const uniq = (values: string[]) => [...new Set(values)].join(",");
  const q = new URLSearchParams({ genders: uniq(items.map((i) => i.gender)), catPaths: uniq(items.map((i) => i.category)) });
  // Stores write both "XXL" and "2XL"; include both spellings so the grid finds them.
  const alias: Record<string, string> = { "2XL": "XXL", "3XL": "XXXL" };
  // A brand filter would hide the items that follow every brand.
  if (items.every((i) => i.brands.length > 0)) q.set("brands", uniq(items.flatMap((i) => i.brands)));
  // A size filter would hide the items that have no sizes.
  if (items.every((i) => i.sizes.length > 0)) {
    q.set("sizes", uniq(items.flatMap((i) => i.sizes).flatMap((s) => (alias[s] ? [s, alias[s]] : [s]))));
  }
  const minDiscount = Math.min(...items.map((i) => i.minDiscount));
  if (minDiscount > 50) q.set("minDiscount", String(minDiscount));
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
    url: n === 1 ? `/ponuda/${top.id}` : itemsToUrl(prefs.items.filter((i) => matches.some((d) => itemMatches(d, i)))),
  };
}
