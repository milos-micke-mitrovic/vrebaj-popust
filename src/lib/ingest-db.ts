// Server-side D1 write/read operations behind /api/ingest. These run on the Worker
// (where the D1 binding lives) via the per-request Prisma client. The scrapers no
// longer touch the DB directly — they POST here (see src/scraper/db-writer.ts).
import { getPrisma } from "@/lib/db";
import { jsonArrayHasAny, parseStringArray, stringifyStringArray } from "@/lib/json-array";
import type { Prisma } from "@prisma/client";
import type {
  DealInput,
  DealDetailsInput,
  DealToDetail,
  ScrapeRunSummary,
} from "@/lib/ingest-types";
import type { Store } from "@/types/deal";
import { STORES } from "@/lib/stores";

/**
 * Expand compound sizes so exact-match filtering works.
 * "43-45" → ["43","44","45"], "38 2/3" → ["38","39"], "S/M" → ["S","M"], etc.
 * Stores also write them glued ("382/3", "3536") or with other text ("I (35-38)", "PLAVA, Size: 98").
 * Codes that only mean "no size" are dropped.
 * (Moved server-side from the old db-writer so all write-time transforms live here.)
 */
const NO_SIZE = /^(bv|x|unsz|ns|os|osfm|osfw|onesz|1size|one ?size|univ\.?|uni|adult|youth|multi)$/i;
const LETTER_SIZES: Record<string, string> = { SM: "S", MD: "M", LG: "L" };

function cleanSize(raw: string): string {
  let s = raw.trim();
  if (s.includes(",") && /[a-z]{3,}:?/i.test(s)) {
    s = s.match(/\bsize:\s*([^,]+)/i)?.[1].trim() ?? s.split(",")[0].trim();
    if (/^[a-z]{4,}$/i.test(s) && !/^x+[sl]$/i.test(s)) return ""; // a colour or country, not a size
  }
  s = s.replace(/^[IV]+\s+\(?(\d+-\d+)\)?$/, "$1").replace(/^(\d+-\d+)\s+[IV]+$/, "$1");
  s = s.replace(/^(\d+) ?cm$/i, "$1").replace(/^(\d{2})[. ]?([12]\/3)$/, "$1 $2");
  if (/^[smlx]+$/i.test(s)) s = s.toUpperCase();
  if (NO_SIZE.test(s)) return "";
  const glued = s.match(/^(\d{2})(\d{2})$/);
  if (glued && +glued[1] < +glued[2] && +glued[2] <= 50 && +glued[2] - +glued[1] <= 5) return `${glued[1]}-${glued[2]}`;
  return LETTER_SIZES[s] ?? s;
}

export function normalizeSizes(sizes: string[]): string[] {
  const result = new Set<string>();

  for (const raw of sizes) {
    const s = cleanSize(raw);
    if (!s) continue;

    const rangeMatch = s.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const lo = parseInt(rangeMatch[1]);
      const hi = parseInt(rangeMatch[2]);
      for (let i = lo; i <= hi; i++) result.add(String(i));
      continue;
    }

    const fracMatch = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (fracMatch) {
      const whole = parseInt(fracMatch[1]);
      result.add(String(whole));
      result.add(String(whole + 1));
      continue;
    }

    const decMatch = s.match(/^(\d+)\.(\d+)$/);
    if (decMatch) {
      const num = parseFloat(s);
      result.add(String(Math.floor(num)));
      result.add(String(Math.ceil(num)));
      continue;
    }

    if (/^[A-Za-z0-9]+\/[A-Za-z0-9]+$/.test(s)) {
      for (const part of s.split("/")) result.add(part.toUpperCase());
      continue;
    }

    result.add(s);
  }

  return [...result];
}

// Minimum products for a scrape to be considered successful. If a run finds fewer,
// cleanup is skipped so a broken scraper can't wipe a store's catalogue.
const MIN_PRODUCTS_THRESHOLD = Object.fromEntries(
  Object.entries(STORES).map(([id, s]) => [id, s.minDeals])
) as Record<Store, number>;

/**
 * Upsert a batch of deals. Each is wrapped in its own try/catch so one bad product
 * can't abort the batch; returns the count written and any per-deal failures.
 */
export async function upsertDeals(
  deals: DealInput[]
): Promise<{ ok: number; failed: { url: string; error: string }[] }> {
  const prisma = await getPrisma();
  let ok = 0;
  const failed: { url: string; error: string }[] = [];

  for (const deal of deals) {
    try {
      const sizes = deal.sizes ? normalizeSizes(deal.sizes) : undefined;
      // scrapedAt comes from the scraper's clock (ISO); fall back to now.
      const scrapedAt = deal.scrapedAt ? new Date(deal.scrapedAt) : new Date();

      await prisma.deal.upsert({
        where: { url: deal.url },
        update: {
          name: deal.name,
          // null = "listing doesn't know" (sportdepot gets brands from product pages), so
          // don't erase a brand the details pass found.
          ...(deal.brand != null && { brand: deal.brand }),
          originalPrice: deal.originalPrice,
          salePrice: deal.salePrice,
          discountPercent: deal.discountPercent,
          imageUrl: deal.imageUrl,
          scrapedAt,
          // Only overwrite detail-scraper fields if explicitly provided — list scrapers
          // that don't know a product's category/gender (trefsport) used to blank them
          // nightly, undoing the details scraper's work for up to a week.
          ...(deal.categories && deal.categories.length > 0 && { categories: stringifyStringArray(deal.categories) }),
          ...(deal.gender && deal.gender !== "unisex" && { gender: deal.gender }),
          ...(sizes && sizes.length > 0 && { sizes: stringifyStringArray(sizes) }),
          ...(deal.description != null && { description: deal.description }),
          ...(deal.detailImageUrl != null && { detailImageUrl: deal.detailImageUrl }),
          ...(deal.detailsComplete && { detailsScrapedAt: scrapedAt }),
        },
        create: {
          id: deal.id,
          store: deal.store,
          name: deal.name,
          brand: deal.brand,
          originalPrice: deal.originalPrice,
          salePrice: deal.salePrice,
          discountPercent: deal.discountPercent,
          url: deal.url,
          imageUrl: deal.imageUrl,
          sizes: stringifyStringArray(sizes),
          description: deal.description || null,
          detailImageUrl: deal.detailImageUrl || null,
          categories: stringifyStringArray(deal.categories),
          gender: deal.gender || "unisex",
          scrapedAt,
          ...(deal.detailsComplete && { detailsScrapedAt: scrapedAt }),
        },
      });
      ok++;
    } catch (err) {
      failed.push({ url: deal.url, error: err instanceof Error ? err.message : String(err) });
    }
  }

  return { ok, failed };
}

export async function updateDealDetails(url: string, details: DealDetailsInput): Promise<void> {
  const prisma = await getPrisma();
  await prisma.deal.update({
    where: { url },
    data: {
      // Only overwrite array columns when provided (undefined = leave unchanged).
      ...(details.sizes && { sizes: stringifyStringArray(normalizeSizes(details.sizes)) }),
      stockLeft: details.stockLeft,
      description: details.description,
      detailImageUrl: details.detailImageUrl,
      ...(details.categories && { categories: stringifyStringArray(details.categories) }),
      ...(details.brand && { brand: details.brand }),
      gender: details.gender,
      detailsScrapedAt: new Date(),
    },
  });
}

export async function logScrapeRun(
  store: Store,
  totalScraped: number,
  filteredCount: number,
  errors: string[]
): Promise<void> {
  const prisma = await getPrisma();
  await prisma.scrapeRun.create({
    data: {
      store,
      totalScraped,
      filteredCount,
      errors: stringifyStringArray(errors),
      completedAt: new Date(),
    },
  });
}

/**
 * Delete a store's stale products after a successful scrape: rows not touched this
 * run (scrapedAt < scrapeStartTime). Skipped if the run found fewer than the store's
 * threshold, so a broken scraper can't wipe the catalogue. scrapeStartTime is the
 * scraper's clock (same as the scrapedAt it wrote), avoiding cross-clock skew.
 */
const MIN_LISTING_FOR_CLEANUP = 50;

export async function cleanupStaleProducts(
  store: Store,
  scrapeStartTime: string,
  productsFound: number,
  listingScraped = 0
): Promise<number> {
  const threshold = MIN_PRODUCTS_THRESHOLD[store] ?? 10;
  // Skip cleanup on a suspiciously small run (likely a broken/blocked scrape) — unless
  // the scraper read a full listing without errors (listingScraped) and few products
  // simply qualify anymore, e.g. a store repriced its sale below 50%. Then the old
  // deals really are stale and must go, or we'd keep advertising discounts that ended.
  if (productsFound < threshold && listingScraped < MIN_LISTING_FOR_CLEANUP) return 0;

  const prisma = await getPrisma();
  const result = await prisma.deal.deleteMany({
    where: { store, scrapedAt: { lt: new Date(scrapeStartTime) } },
  });
  return result.count;
}

export async function deleteDealByUrl(url: string): Promise<boolean> {
  const prisma = await getPrisma();
  try {
    await prisma.deal.delete({ where: { url } });
    return true;
  } catch {
    return false;
  }
}

/**
 * Deals that still need detail scraping: never scraped, or scraped more than
 * `staleDays` ago (never-scraped first). staleBefore is computed here (server clock)
 * to match detailsScrapedAt, which is also written server-side.
 */
export async function getDealsForDetailScraping(
  store: Store,
  staleDays = 7
): Promise<DealToDetail[]> {
  const prisma = await getPrisma();
  const staleBefore = new Date(Date.now() - staleDays * 24 * 60 * 60 * 1000);
  return prisma.deal.findMany({
    where: {
      store,
      OR: [{ detailsScrapedAt: null }, { detailsScrapedAt: { lt: staleBefore } }],
    },
    select: { id: true, url: true, name: true },
    // SQLite sorts NULLs first in ASC order, so never-scraped deals come first
    // without an explicit `nulls` clause (which SQLite/D1 doesn't support).
    orderBy: { detailsScrapedAt: "asc" },
  });
}

/** Recent scrape runs (last `sinceHours`), newest first — feeds the health-check. */
export async function getRecentScrapeRuns(sinceHours = 6): Promise<ScrapeRunSummary[]> {
  const prisma = await getPrisma();
  const cutoff = new Date(Date.now() - sinceHours * 60 * 60 * 1000);
  const runs = await prisma.scrapeRun.findMany({
    where: { startedAt: { gte: cutoff } },
    orderBy: { startedAt: "desc" },
    select: { store: true, totalScraped: true, filteredCount: true, errors: true, startedAt: true },
  });
  return runs.map((r) => ({
    store: r.store,
    totalScraped: r.totalScraped,
    filteredCount: r.filteredCount,
    errors: r.errors,
    startedAt: r.startedAt.toISOString(),
  }));
}

/** Candidates for the daily Telegram post; `pickChannelDeals` chooses from them. Newest first, so the cap drops old deals. */
export async function getChannelDeals(query: { categoryPaths: string[]; gender: string }) {
  const prisma = await getPrisma();
  return prisma.deal.findMany({
    where: {
      discountPercent: { gte: 50 },
      gender: query.gender,
      ...(jsonArrayHasAny("categories", query.categoryPaths) as Prisma.DealWhereInput),
    },
    orderBy: [{ createdAt: "desc" }, { discountPercent: "desc" }],
    take: 1000,
    select: {
      id: true, store: true, name: true, brand: true, originalPrice: true, salePrice: true,
      discountPercent: true, imageUrl: true, detailImageUrl: true, sizes: true, createdAt: true,
    },
  });
}

/**
 * Everything the nightly push-alert job needs in one call: every subscription, plus
 * the deals that first appeared within `sinceHours` (the job filters per subscriber by
 * its own lastNotifiedAt, so this window only needs to cover the longest gap).
 */
export async function getPushWork(sinceHours = 48) {
  const prisma = await getPrisma();
  const since = new Date(Date.now() - sinceHours * 60 * 60 * 1000);
  const [subscriptions, deals] = await Promise.all([
    prisma.pushSubscription.findMany({
      select: { endpoint: true, p256dh: true, auth: true, prefs: true, lastNotifiedAt: true, createdAt: true },
    }),
    prisma.deal.findMany({
      where: { createdAt: { gte: since }, discountPercent: { gte: 50 } },
      select: {
        id: true, name: true, brand: true, discountPercent: true, salePrice: true,
        gender: true, categories: true, sizes: true, createdAt: true,
      },
    }),
  ]);
  return {
    subscriptions: subscriptions.map((s) => ({
      ...s,
      lastNotifiedAt: (s.lastNotifiedAt ?? s.createdAt).toISOString(),
      createdAt: s.createdAt.toISOString(),
    })),
    deals: deals.map((d) => ({
      ...d,
      categories: parseStringArray(d.categories),
      sizes: parseStringArray(d.sizes),
      createdAt: d.createdAt.toISOString(),
    })),
  };
}

/** Record a push run: advance processed subscribers' window, drop expired subscriptions. */
export async function finishPushRun(processed: string[], gone: string[]): Promise<void> {
  const prisma = await getPrisma();
  const now = new Date();
  for (let i = 0; i < gone.length; i += 50) {
    await prisma.pushSubscription.deleteMany({ where: { endpoint: { in: gone.slice(i, i + 50) } } });
  }
  const goneSet = new Set(gone);
  const keep = processed.filter((e) => !goneSet.has(e));
  for (let i = 0; i < keep.length; i += 50) {
    await prisma.pushSubscription.updateMany({
      where: { endpoint: { in: keep.slice(i, i + 50) } },
      data: { lastNotifiedAt: now },
    });
  }
}
