/**
 * The one list of stores the site tracks. Adding a store = add an entry here (plus its
 * logo in public/logos/ and its scraper + workflow); everything else derives from this.
 */
export interface StoreConfig {
  /** Full name, used in lists and copy ("Buzz Sneakers"). */
  name: string;
  /** Shorter name on deal cards, carousels and SEO titles ("Buzz"). */
  cardName: string;
  /** Text badge when the logo image fails to load. */
  badge: string;
  /** URL slug for /ponude/<slug> store pages. */
  slug: string;
  logo: string;
  url: string;
  /** Tailwind background for logo fallbacks. */
  color: string;
  /** Below this many deals a run looks broken, so stale cleanup is skipped. */
  minDeals: number;
}

export const STORES = {
  djaksport: { name: "Djak Sport", cardName: "Djak Sport", badge: "DJAK", slug: "djak-sport", logo: "/logos/djaksport.png", url: "https://www.djaksport.com", color: "bg-red-600", minDeals: 10 },
  planeta: { name: "Planeta Sport", cardName: "Planeta Sport", badge: "PLANETA", slug: "planeta-sport", logo: "/logos/planeta.png", url: "https://planetasport.rs", color: "bg-blue-600", minDeals: 50 },
  sportvision: { name: "Sport Vision", cardName: "Sport Vision", badge: "SV", slug: "sport-vision", logo: "/logos/sportvision.png", url: "https://www.sportvision.rs", color: "bg-orange-600", minDeals: 10 },
  nsport: { name: "N Sport", cardName: "N Sport", badge: "N-SPORT", slug: "n-sport", logo: "/logos/nsport.jpg", url: "https://www.n-sport.net", color: "bg-green-600", minDeals: 5 },
  buzz: { name: "Buzz Sneakers", cardName: "Buzz", badge: "BUZZ", slug: "buzz", logo: "/logos/buzz.png", url: "https://www.buzzsneakers.rs", color: "bg-yellow-500", minDeals: 10 },
  intersport: { name: "Intersport", cardName: "Intersport", badge: "INTER", slug: "intersport", logo: "/logos/intersport.jpg", url: "https://www.intersport.rs", color: "bg-blue-700", minDeals: 10 },
  extrasports: { name: "Extra Sports", cardName: "Extra Sports", badge: "EXTRA", slug: "extra-sports", logo: "/logos/extrasports.png", url: "https://www.extrasports.com/SRB_rs", color: "bg-sky-600", minDeals: 20 },
  sportdepot: { name: "Sport Depot", cardName: "Sport Depot", badge: "DEPOT", slug: "sport-depot", logo: "/logos/sportdepot.png", url: "https://www.sportdepot.rs", color: "bg-emerald-700", minDeals: 10 },
  trefsport: { name: "Tref Sport", cardName: "Tref Sport", badge: "TREF", slug: "tref-sport", logo: "/logos/trefsport.png", url: "https://trefsport.com", color: "bg-teal-600", minDeals: 5 },
} as const satisfies Record<string, StoreConfig>;

export type Store = keyof typeof STORES;

export const STORE_IDS = Object.keys(STORES) as Store[];

/** "A, B, C i D" — Serbian list of every store's full name, for site copy. */
export function storeNameList(): string {
  const names = STORE_IDS.map((s) => STORES[s].name);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}` : names.join("");
}

/** URL slug → store id, e.g. "djak-sport" → "djaksport". */
export const STORE_BY_SLUG: Record<string, Store> = Object.fromEntries(
  STORE_IDS.map((s) => [STORES[s].slug, s])
);
