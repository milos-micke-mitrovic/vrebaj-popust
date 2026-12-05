import { Category, Gender, Store } from "@/types/deal";

// Known stores (URL slug → internal Store value)
// Must match sitemap.ts exactly
const STORE_SLUGS: Record<string, Store> = {
  buzz: "buzz",
  intersport: "intersport",
};

// Known genders (URL slug → internal value)
const GENDER_SLUGS: Record<string, Gender> = {
  muski: "muski",
  zenski: "zenski",
  deciji: "deciji",
};

// Known categories (URL slug → internal Category value)
const CATEGORY_SLUGS: Record<string, Category> = {
  patike: "patike",
  cipele: "cipele",
  cizme: "cizme",
  jakne: "jakna",
  majice: "majica",
  duksevi: "duks",
  trenerke: "trenerka",
  sorcevi: "sorc",
  helanke: "helanke",
  ranac: "ranac",
};

// Known multi-word stores (URL slug → Store value)
// Must match sitemap.ts exactly
const MULTI_WORD_STORES: Record<string, Store> = {
  "djak-sport": "djaksport",
  "sport-vision": "sportvision",
  "n-sport": "nsport",
  "tref-sport": "trefsport",
};

// Known multi-word brands (URL slug → brand name for API)
// These must be matched FIRST before splitting by dash
const MULTI_WORD_BRANDS: Record<string, string> = {
  "new-balance": "NEW BALANCE",
  "under-armour": "UNDER ARMOUR",
  "the-north-face": "THE NORTH FACE",
  "tommy-hilfiger": "TOMMY HILFIGER",
  "calvin-klein": "CALVIN KLEIN",
  "la-terra": "LA TERRA",  // top organic query cluster ("la terra patike")
  "sergio-tacchini": "SERGIO TACCHINI",
};

// Brands are stored uppercase ("LA TERRA"); display them Title-Cased so search
// snippets and headings read "La Terra na popustu", not the spammy ALL-CAPS form.
export function brandDisplay(brand: string): string {
  return brand
    .toLocaleLowerCase("sr-Latn")
    .replace(/(^|[\s\-/])(\p{L})/gu, (_m, sep, ch) => sep + ch.toLocaleUpperCase("sr-Latn"));
}

// Display names for genders
const GENDER_DISPLAY: Record<Gender, string> = {
  muski: "muškarce",
  zenski: "žene",
  deciji: "decu",
  unisex: "sve",
};

// Display names for categories (plural for titles)
const CATEGORY_DISPLAY: Record<Category, string> = {
  patike: "patike",
  cipele: "cipele",
  cizme: "čizme",
  jakna: "jakne",
  majica: "majice",
  duks: "duksevi",
  trenerka: "trenerke",
  sorc: "šorcevi",
  helanke: "helanke",
  ranac: "torbe",
  ostalo: "ostalo",
};

// Display names for stores
const STORE_DISPLAY: Record<Store, string> = {
  djaksport: "Djak Sport",
  sportvision: "Sport Vision",
  nsport: "N Sport",
  buzz: "Buzz",
  intersport: "Intersport",
  trefsport: "Tref Sport",
};

export interface ParsedFilter {
  gender: Gender | null;
  brand: string | null;      // Uppercase for API
  brandSlug: string | null;  // Original slug
  category: Category | null;
  categorySlug: string | null;
  store: Store | null;
  isValid: boolean;
}

/**
 * Smart parser for filter slugs like:
 * - "nike" → brand only
 * - "patike" → category only
 * - "muski" → gender only
 * - "nike-patike" → brand + category
 * - "muski-nike" → gender + brand
 * - "muski-nike-patike" → all three
 * - "the-north-face-jakne" → multi-word brand + category
 */
export function parseFilterSlug(slug: string): ParsedFilter {
  const result: ParsedFilter = {
    gender: null,
    brand: null,
    brandSlug: null,
    category: null,
    categorySlug: null,
    store: null,
    isValid: false,
  };

  if (!slug) return result;

  let remaining = slug.toLowerCase();
  const parts: string[] = [];

  // Step 1: Extract known multi-word stores first
  for (const [storeSlug, storeValue] of Object.entries(MULTI_WORD_STORES)) {
    if (remaining.includes(storeSlug)) {
      result.store = storeValue;
      // Remove the store from remaining string
      remaining = remaining.replace(storeSlug, "").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
      break;
    }
  }

  // Step 2: Extract known multi-word brands
  for (const [brandSlug, brandName] of Object.entries(MULTI_WORD_BRANDS)) {
    if (remaining.includes(brandSlug)) {
      result.brand = brandName;
      result.brandSlug = brandSlug;
      // Remove the brand from remaining string
      remaining = remaining.replace(brandSlug, "").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
      break;
    }
  }

  // Step 2: Split remaining by dash and identify each part
  if (remaining) {
    parts.push(...remaining.split("-").filter(Boolean));
  }

  for (const part of parts) {
    // Check if it's a store FIRST (before treating as brand)
    if (STORE_SLUGS[part] && !result.store) {
      result.store = STORE_SLUGS[part];
    }
    // Check if it's a gender
    else if (GENDER_SLUGS[part] && !result.gender) {
      result.gender = GENDER_SLUGS[part];
    }
    // Check if it's a category
    else if (CATEGORY_SLUGS[part] && !result.category) {
      result.category = CATEGORY_SLUGS[part];
      result.categorySlug = part;
    }
    // Otherwise it's a brand (if we don't have one yet)
    else if (!result.brand && part.length > 1) {
      result.brand = part.toUpperCase();
      result.brandSlug = part;
    }
  }

  // Valid if we found at least one filter
  result.isValid = !!(result.gender || result.brand || result.category || result.store);

  return result;
}

/**
 * Canonical slug for a parsed filter, in the sitemap's order: store → brand → category →
 * gender. "muski-patike" and "patike-muski" render the same page, so non-canonical
 * orders redirect here instead of competing as duplicates in search.
 */
export function buildFilterSlug(parsed: ParsedFilter): string {
  const storeSlug = parsed.store
    ? Object.entries({ ...MULTI_WORD_STORES, ...STORE_SLUGS }).find(([, s]) => s === parsed.store)?.[0]
    : null;
  return [storeSlug, parsed.brandSlug, parsed.categorySlug, parsed.gender].filter(Boolean).join("-");
}

// Permanent SEO landing pages (listed in the sitemap, linked from related-page blocks).
// Slugs must be canonical (see buildFilterSlug).
export const SEO_FILTER_PAGES = [
  // Categories
  "patike", "cipele", "cizme", "jakne", "trenerke", "majice", "duksevi", "sorcevi", "helanke",
  // Top brands
  "nike", "adidas", "puma", "new-balance", "under-armour", "reebok", "converse", "fila",
  "champion", "vans", "skechers", "asics", "jordan", "the-north-face", "columbia", "hoka",
  "timberland", "lacoste", "tommy-hilfiger", "calvin-klein", "levis", "hummel", "umbro",
  "kappa", "ellesse", "diadora", "mizuno", "salomon", "crocs", "la-terra", "joma", "rang",
  "sergio-tacchini",
  // Genders
  "muski", "zenski", "deciji",
  // Stores
  "djak-sport", "sport-vision", "n-sport", "buzz", "intersport", "tref-sport",
  // Brand + gender / brand + category / category + gender
  "nike-muski", "nike-zenski", "nike-patike", "nike-duksevi", "nike-jakne",
  "adidas-muski", "adidas-zenski", "adidas-patike", "adidas-duksevi", "adidas-jakne",
  "puma-muski", "puma-zenski", "puma-patike", "puma-duksevi",
  "patike-muski", "patike-zenski", "patike-deciji",
  "trenerke-muski", "trenerke-zenski", "jakne-muski", "jakne-zenski",
  "duksevi-muski", "duksevi-zenski", "helanke-zenski", "majice-muski", "majice-zenski",
  // Store + brand
  "djak-sport-nike", "djak-sport-adidas", "sport-vision-nike", "sport-vision-adidas",
  // Brand + category driven by search trends / Search Console
  "new-balance-patike", "jordan-patike", "the-north-face-jakne", "columbia-jakne",
  "under-armour-majice", "reebok-patike", "converse-patike", "vans-patike",
  "la-terra-patike", "joma-patike", "sergio-tacchini-patike", "rang-patike",
  "skechers-patike", "hoka-patike", "asics-patike",
];

/**
 * Landing pages that share a brand, category, gender or store with this one — rendered
 * as crawlable links so ranking signals flow between related pages.
 */
export function getRelatedFilters(parsed: ParsedFilter, limit = 12): { slug: string; label: string }[] {
  const self = buildFilterSlug(parsed);
  const dims = (p: ParsedFilter) => [p.store, p.brand, p.category, p.gender];
  const mine = dims(parsed);
  return SEO_FILTER_PAGES.filter((slug) => slug !== self)
    .map((slug) => {
      const other = parseFilterSlug(slug);
      const shared = dims(other).filter((v, i) => v && v === mine[i]).length;
      return { slug, label: getFilterSubject(other), shared };
    })
    .filter((r) => r.shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, limit)
    .map(({ slug, label }) => ({ slug, label }));
}

/**
 * Generate SEO title from parsed filter
 */
export function generateSeoTitle(parsed: ParsedFilter): string {
  const parts: string[] = [];

  if (parsed.brand) {
    parts.push(brandDisplay(parsed.brand));
  }

  if (parsed.category) {
    parts.push(CATEGORY_DISPLAY[parsed.category]);
  }

  if (parsed.gender) {
    parts.push(`za ${GENDER_DISPLAY[parsed.gender]}`);
  }

  if (parsed.store) {
    parts.push(`u ${STORE_DISPLAY[parsed.store]}`);
  }

  if (parts.length === 0) {
    return "Proizvodi na popustu";
  }

  // Capitalize first letter
  const title = parts.join(" ");
  return title.charAt(0).toUpperCase() + title.slice(1) + " na popustu";
}

/**
 * Generate SEO description from parsed filter (for meta tags)
 */
export function generateSeoDescription(parsed: ParsedFilter): string {
  // Build the main subject
  const brandText = parsed.brand ? brandDisplay(parsed.brand) : "";
  const categoryText = parsed.category ? CATEGORY_DISPLAY[parsed.category] : "";
  const genderText = parsed.gender ? `za ${GENDER_DISPLAY[parsed.gender]}` : "";
  const storeText = parsed.store ? `u ${STORE_DISPLAY[parsed.store]}` : "";

  // Combine parts intelligently
  const parts: string[] = [];
  if (brandText) parts.push(brandText);
  if (categoryText) parts.push(categoryText);
  if (genderText) parts.push(genderText);
  if (storeText) parts.push(storeText);

  const subject = parts.length > 0 ? parts.join(" ") : "Sportska oprema";

  // For brand-only pages, mention stores to improve CTR in search results
  const storesMention = parsed.brand && !parsed.store
    ? " Pratimo Djak Sport, Sport Vision i druge prodavnice."
    : "";

  return `${subject} sa sniženjima preko 50%. Uporedi cene i pronađi najveće popuste u Srbiji.${storesMention}`;
}

/**
 * Title-cased noun phrase for the filter, e.g. "Joma patike za muškarce".
 */
export function getFilterSubject(parsed: ParsedFilter): string {
  const parts: string[] = [];
  if (parsed.brand) parts.push(brandDisplay(parsed.brand));
  if (parsed.category) parts.push(CATEGORY_DISPLAY[parsed.category]);
  if (parsed.gender) parts.push(`za ${GENDER_DISPLAY[parsed.gender]}`);
  if (parsed.store) parts.push(`u prodavnici ${STORE_DISPLAY[parsed.store]}`);
  return parts.join(" ") || "Sportska oprema";
}

/**
 * Unique intro paragraph so each landing page carries real, indexable prose
 * instead of being treated as a thin/duplicate filtered grid by Google.
 */
export function generateSeoIntro(parsed: ParsedFilter, count: number): string {
  const subject = getFilterSubject(parsed);
  const countText =
    count > 0
      ? `Trenutno izdvajamo ${count} ${count === 1 ? "proizvod" : "proizvoda"} na sniženju preko 50%.`
      : "Pratimo sniženja preko 50% i dodajemo nove ponude svakog dana.";
  return `${subject} na popustu — sve na jednom mestu. ${countText} Cene poredimo iz vodećih sportskih prodavnica u Srbiji (Djak Sport, Sport Vision, N Sport, Buzz, Intersport i Tref Sport) kako biste lako pronašli najveće popuste. Ponude se ažuriraju svakodnevno.`;
}

/**
 * Generate keywords from parsed filter
 */
export function generateKeywords(parsed: ParsedFilter): string[] {
  const keywords: string[] = [];

  if (parsed.brand) {
    const b = parsed.brand.toLowerCase();
    keywords.push(`${b} popust`);
    keywords.push(`${b} akcija`);
    keywords.push(`${b} srbija`);
    keywords.push(`${b} online kupovina`);
    keywords.push(`${b} sniženje`);
  }

  if (parsed.category) {
    const cat = CATEGORY_DISPLAY[parsed.category];
    keywords.push(`${cat} popust`);
    keywords.push(`${cat} akcija`);
    keywords.push(`${cat} sniženje`);
    keywords.push(`${cat} rasprodaja`);
    keywords.push(`jeftino ${cat}`);
  }

  if (parsed.gender) {
    const g = parsed.gender === "muski" ? "muški" : parsed.gender === "zenski" ? "ženski" : "dečiji";
    keywords.push(`${g} sportska oprema`);
    keywords.push(`${g} sportska odeća`);
  }

  if (parsed.store) {
    const s = STORE_DISPLAY[parsed.store];
    keywords.push(`${s} popust`);
    keywords.push(`${s} akcija`);
  }

  if (parsed.brand && parsed.category) {
    keywords.push(`${parsed.brand.toLowerCase()} ${CATEGORY_DISPLAY[parsed.category]} popust`);
    keywords.push(`${parsed.brand.toLowerCase()} ${CATEGORY_DISPLAY[parsed.category]} akcija`);
  }

  if (parsed.store && parsed.brand) {
    keywords.push(`${parsed.brand.toLowerCase()} ${STORE_DISPLAY[parsed.store]} popust`);
  }

  keywords.push("online kupovina", "srbija", "beograd", "novi sad");

  return keywords;
}

/**
 * Generate intro text for filter pages (visible SEO content)
 */
export function generateIntroText(parsed: ParsedFilter): string {
  const parts: string[] = [];

  if (parsed.brand && parsed.category) {
    const cat = CATEGORY_DISPLAY[parsed.category];
    parts.push(`Pogledajte ${parsed.brand} ${cat} sa popustom preko 50%.`);
    parts.push(`Pronađite ${cat} od brenda ${parsed.brand} po sniženim cenama u sportskim prodavnicama u Srbiji.`);
  } else if (parsed.brand) {
    parts.push(`Pogledajte ${parsed.brand} proizvode sa popustom preko 50%.`);
    parts.push(`Pronađite sportsku opremu, obuću i odeću od brenda ${parsed.brand} po sniženim cenama u Srbiji.`);
  } else if (parsed.category) {
    const cat = CATEGORY_DISPLAY[parsed.category];
    parts.push(`Pronađite ${cat} na popustu preko 50%.`);
    parts.push(`Pregledajte ${cat} iz najvećih sportskih prodavnica u Srbiji po sniženim cenama.`);
  } else if (parsed.store) {
    const store = STORE_DISPLAY[parsed.store];
    parts.push(`Pogledajte sve ponude iz prodavnice ${store} sa popustom preko 50%.`);
    parts.push(`Pronađite sportsku opremu, obuću i odeću iz ${store} po sniženim cenama.`);
  } else if (parsed.gender) {
    const g = GENDER_DISPLAY[parsed.gender];
    parts.push(`Pronađite sportsku opremu za ${g} sa popustom preko 50%.`);
    parts.push(`Pregledajte ponude iz najvećih sportskih prodavnica u Srbiji.`);
  }

  if (parsed.gender && (parsed.brand || parsed.category)) {
    const g = GENDER_DISPLAY[parsed.gender];
    parts.push(`Filtrirana ponuda za ${g}.`);
  }

  if (parsed.store && (parsed.brand || parsed.category)) {
    const store = STORE_DISPLAY[parsed.store];
    parts.push(`Dostupno u prodavnici ${store}.`);
  }

  return parts.join(" ");
}

// Export constants for use elsewhere
export { GENDER_SLUGS, CATEGORY_SLUGS, GENDER_DISPLAY, CATEGORY_DISPLAY, STORE_SLUGS, STORE_DISPLAY };
