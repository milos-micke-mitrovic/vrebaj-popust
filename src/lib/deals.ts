import { getPrisma } from "./db";
import { cachedQuery } from "./query-cache";
import type { Deal as PrismaDeal, Prisma } from "@prisma/client";
import { Deal, Store, Gender, Category } from "@/types/deal";
import { mapCategory } from "./category-mapper";
import { extractGenderFromNameUrl } from "./gender-mapper";
import { getBrandVariants, normalizeBrand } from "./brand-utils";
import { jsonArrayHasAny, parseStringArray } from "./json-array";
import { STORES } from "@/lib/stores";

// Map CategoryPath (e.g., "obuca/patike") to legacy Category type
function mapCategoryPathToCategory(categoryPath: string): Category {
  const path = categoryPath.toLowerCase();

  // Obuca mappings
  if (path.includes("obuca/patike") || path.includes("kopacke")) return "patike";
  if (path.includes("obuca/cipele")) return "cipele";
  if (path.includes("obuca/cizme")) return "cizme";
  if (path.includes("obuca/sandale") || path.includes("obuca/papuce")) return "patike"; // Group with patike for now

  // Odeca mappings
  if (path.includes("odeca/jakne")) return "jakna";
  if (path.includes("odeca/majice") || path.includes("odeca/dres")) return "majica";
  if (path.includes("odeca/duksevi") || path.includes("odeca/dukserice")) return "duks";
  if (path.includes("odeca/trenerke") || path.includes("odeca/pantalone")) return "trenerka";
  if (path.includes("odeca/sorcevi") || path.includes("odeca/bermude")) return "sorc";
  if (path.includes("odeca/helanke")) return "helanke";

  // Oprema mappings
  if (path.includes("oprema/torbe")) return "ranac";

  return "ostalo";
}

// Extract category from product name and URL (fallback if no categories in DB)
function extractCategoryFromName(name: string, url?: string): Category {
  // Extract path only from URL, excluding domain (to avoid matching "sneaker" from "buzzsneakers.rs")
  let urlPath = "";
  if (url) {
    try {
      urlPath = new URL(url).pathname;
    } catch {
      urlPath = url.replace(/https?:\/\/[^/]+/i, "");
    }
  }
  const cat = mapCategory(`${name} ${urlPath}`);
  if (cat) return mapCategoryPathToCategory(cat);
  return "ostalo";
}

// Get category - prefer DB categories, fallback to name/URL extraction
function getCategory(categories: string[], name: string, url?: string): Category {
  // If we have categories from DB, use the first one
  if (categories && categories.length > 0) {
    return mapCategoryPathToCategory(categories[0]);
  }
  // Fallback to extracting from name and URL
  return extractCategoryFromName(name, url);
}


export const STORE_INFO = Object.fromEntries(
  Object.entries(STORES).map(([id, s]) => [id, { name: s.name, logo: s.logo, url: s.url }])
) as Record<Store, { name: string; logo: string; url: string }>;

// Convert Prisma deal to app Deal type
function convertDeal(prismaDeal: PrismaDeal): Deal {
  // sizes/categories are stored as JSON-array TEXT on SQLite/D1 — parse to string[].
  const sizes = parseStringArray(prismaDeal.sizes);
  const categories = parseStringArray(prismaDeal.categories);
  return {
    id: prismaDeal.id,
    store: prismaDeal.store as Store,
    name: prismaDeal.name,
    brand: prismaDeal.brand ? normalizeBrand(prismaDeal.brand) : null,
    originalPrice: prismaDeal.originalPrice,
    salePrice: prismaDeal.salePrice,
    discountPercent: prismaDeal.discountPercent,
    url: prismaDeal.url,
    imageUrl: prismaDeal.imageUrl,
    gender: (prismaDeal.gender as Gender) || extractGenderFromNameUrl(prismaDeal.name, prismaDeal.url),
    category: getCategory(categories, prismaDeal.name, prismaDeal.url),
    scrapedAt: prismaDeal.scrapedAt,
    createdAt: prismaDeal.createdAt,
    sizes,
    stockLeft: prismaDeal.stockLeft,
    description: prismaDeal.description,
    detailImageUrl: prismaDeal.detailImageUrl,
    detailsScrapedAt: prismaDeal.detailsScrapedAt || undefined,
    categories: categories as import("@/types/deal").CategoryPath[],
  };
}

// NOTE: never load the whole catalogue in a request. A Worker isolate has 128 MB, and
// materialising ~8,000 full rows per render got requests killed (exceededMemory).
// Everything below asks D1 for only the rows it needs.

export async function getDealByIdAsync(id: string): Promise<Deal | null> {
  const prisma = await getPrisma();
  const prismaDeal = await prisma.deal.findUnique({
    where: { id },
  });
  return prismaDeal ? convertDeal(prismaDeal) : null;
}

export async function countDeals(): Promise<number> {
  return countWhere({});
}

// The three shared reads below repeat constantly with the same arguments, so they are cached.

export async function countWhere(where: Prisma.DealWhereInput): Promise<number> {
  return cachedQuery(`count:${JSON.stringify(where)}`, async () => (await getPrisma()).deal.count({ where }));
}

/** How many deals match, and the highest discount among them. */
export async function summarizeWhere(where: Prisma.DealWhereInput): Promise<{ count: number; maxDiscount: number | null }> {
  return cachedQuery(`summary:${JSON.stringify(where)}`, async () => {
    const agg = await (await getPrisma()).deal.aggregate({ where, _count: true, _max: { discountPercent: true } });
    return { count: agg._count, maxDiscount: agg._max.discountPercent };
  });
}

/** The few fields needed for search-engine lists, highest discount first. */
export async function getListedDeals(where: Prisma.DealWhereInput, limit = 10) {
  return cachedQuery(`listed:${limit}:${JSON.stringify(where)}`, async () =>
    (await getPrisma()).deal.findMany({
      where,
      orderBy: { discountPercent: "desc" },
      take: limit,
      select: { id: true, name: true, brand: true, salePrice: true, imageUrl: true },
    }),
  );
}

/** Highest-discount deals first. */
export async function getTopDeals(limit: number): Promise<Deal[]> {
  return fillFromTiers([{}], limit);
}

// D1 allows at most 100 bound parameters per query.
const ID_CHUNK = 90;

/** Which of `ids` are still live deals (wishlist / recently viewed). */
export async function getExistingDealIds(ids: string[]): Promise<string[]> {
  const prisma = await getPrisma();
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK));
  const rows = await Promise.all(
    chunks.map((chunk) => prisma.deal.findMany({ where: { id: { in: chunk } }, select: { id: true } }))
  );
  return rows.flat().map((r) => r.id);
}

/** Fill up to `limit` deals from `tiers`, best tier first, highest discount first within a tier. */
async function fillFromTiers(
  tiers: Prisma.DealWhereInput[],
  limit: number,
  excludeId?: string
): Promise<Deal[]> {
  const found = new Map<string, Deal>();
  for (const where of tiers) {
    if (found.size >= limit) break;
    // Over-fetch by what we already hold: a later tier can return the same deals again.
    const take = limit + found.size + 1;
    const rows = await cachedQuery(`tier:${take}:${JSON.stringify(where)}`, async () =>
      (await getPrisma()).deal.findMany({ where, orderBy: { discountPercent: "desc" }, take }),
    );
    for (const row of rows) {
      if (found.size >= limit) break;
      if (row.id !== excludeId && !found.has(row.id)) found.set(row.id, convertDeal(row));
    }
  }
  return [...found.values()];
}

const inCategory = (path: string) => jsonArrayHasAny("categories", [path]) as Prisma.DealWhereInput;

/** Top deals of a category for large homepage pictures: stores with clean white-background photos first. */
export async function getShowcaseDeals(path: string, limit: number): Promise<Deal[]> {
  return fillFromTiers([{ AND: [inCategory(path), { store: { in: ["nsport", "djaksport"] } }] }, inCategory(path)], limit);
}

/** Similar deals for a product page: same brand + category first, then same category. */
export async function getRelatedDeals(deal: Deal, limit: number = 8): Promise<Deal[]> {
  const path = deal.categories?.[0] ?? mapCategory(`${deal.name} ${deal.url}`);
  const gender: Prisma.DealWhereInput =
    deal.gender === "unisex" ? {} : { gender: { in: [deal.gender, "unisex"] } };
  const brand: Prisma.DealWhereInput | null = deal.brand ? { brand: { in: getBrandVariants(deal.brand) } } : null;

  const tiers: Prisma.DealWhereInput[] = [];
  if (path) {
    if (brand) tiers.push({ AND: [brand, inCategory(path), gender] });
    tiers.push({ AND: [inCategory(path), gender] });
  } else if (brand) {
    tiers.push({ AND: [brand, gender] });
  }
  return fillFromTiers(tiers, limit, deal.id);
}

/** Alternatives for an expired product, best match on brand, then category, then gender. */
export async function getAlternativeDeals(
  match: { brand: string | null; categoryPath: string | null; gender: string | null },
  limit: number = 8
): Promise<Deal[]> {
  const b = match.brand ? { brand: { in: getBrandVariants(match.brand) } } : null;
  const c = match.categoryPath ? inCategory(match.categoryPath) : null;
  const g = match.gender ? { gender: match.gender } : null;
  const tiers = [[b, c, g], [b, c], [b, g], [b], [c, g], [c], [g]]
    .filter((parts) => parts.every((part) => part !== null))
    .map((parts) => ({ AND: parts as Prisma.DealWhereInput[] }));
  return fillFromTiers([...tiers, {}], limit);
}
