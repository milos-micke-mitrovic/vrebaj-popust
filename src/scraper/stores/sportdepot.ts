import { createHash } from "crypto";
import { JSDOM } from "jsdom";
import { upsertDeal, logScrapeRun, disconnect, cleanupStaleProducts, Store } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";

/**
 * Sport Depot (MerchantPro). Its outlet listing is sorted by discount, ~40 products per
 * page with path pagination (/p2, /p3 — query params are ignored). The site rate-limits
 * (HTTP 429 "Security check") and robots.txt asks for Crawl-delay: 5, so requests are
 * spaced 6s apart — verified fine from GitHub Actions at that pace (Dec 2026).
 * Names are SEO titles that don't reliably start with the brand, so brand, sizes, gender
 * and category come from the product page's JSON-LD in sportdepot-details.
 */
const STORE: Store = "sportdepot";
const BASE_URL = "https://www.sportdepot.rs";
const OUTLET_URL = `${BASE_URL}/catalog/outlet-rasprodaja-400`;
const MIN_DISCOUNT = 50;
const MAX_PAGES = 20;
const REQUEST_GAP_MS = 6000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

interface Product {
  name: string;
  url: string;
  imageUrl: string;
  originalPrice: number;
  salePrice: number;
}

function parsePrice(text: string | null | undefined): number {
  if (!text) return 0;
  const cleaned = text.replace(/RSD|din|\s/gi, "").replace(/\./g, "").replace(",", ".");
  const price = parseFloat(cleaned);
  return isNaN(price) ? 0 : Math.round(price);
}

function generateId(url: string): string {
  const pathOnly = url
    .replace(/https?:\/\/[^\/]+/, "")
    .replace(/[^a-zA-Z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
  const hash = createHash("md5").update(url).digest("hex").slice(0, 8);
  return `${STORE}-${pathOnly}-${hash}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchSportDepot(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "sr,en;q=0.9", Accept: "text/html,application/xhtml+xml" },
    });
    // 429 = their rate limiter; back off well past the crawl delay and retry.
    if (res.status === 429 && attempt < 3) {
      await sleep(30000 * attempt);
      continue;
    }
    return res;
  }
}

export function parseListing(html: string): Product[] {
  const doc = new JSDOM(html).window.document;
  const products: Product[] = [];
  // Only the outlet grid: the page also has a "-20%" products widget below it.
  for (const el of Array.from(doc.querySelectorAll(".products-catalog__container .product--grid")) as Element[]) {
    const link = el.querySelector("a.product__name");
    const url = link?.getAttribute("href")?.split("?")[0] || "";
    const name = link?.textContent?.replace(/\s+/g, " ").trim() || "";
    if (!url || !name) continue;
    const img = el.querySelector("noscript img") || el.querySelector("img.grid-image__image");
    const imageUrl = img?.getAttribute("src")?.includes("no_image") ? img.getAttribute("data-src") || "" : img?.getAttribute("src") || "";
    products.push({
      name,
      url,
      imageUrl,
      salePrice: parsePrice(el.querySelector(".product__info--price-gross")?.textContent),
      originalPrice: parsePrice(el.querySelector(".product__info--old-price-gross")?.textContent),
    });
  }
  return products;
}

async function scrapeSportDepot(): Promise<void> {
  const errors: string[] = [];
  const seen = new Set<string>();
  let totalScraped = 0;
  let totalDeals = 0;
  const scrapeStartTime = new Date();

  console.log("Starting Sport Depot scraper (outlet, sorted by discount)...");

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = page === 1 ? OUTLET_URL : `${OUTLET_URL}/p${page}`;
    console.log(`\n=== Page ${page}: ${url} ===`);
    let products: Product[];
    try {
      const res = await fetchSportDepot(url);
      if (res.status === 404) break; // past the last page
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      products = parseListing(await res.text());
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`page ${page}: ${message}`);
      console.error(`Error on page ${page}:`, message);
      break;
    }
    console.log(`Found ${products.length} products`);
    if (products.length === 0) {
      if (page === 1) errors.push("outlet listing returned no products (markup or URL changed?)");
      break;
    }

    let pageDeals = 0;
    let newOnPage = 0;
    for (const p of products) {
      if (seen.has(p.url)) continue;
      seen.add(p.url);
      newOnPage++;
      totalScraped++;
      if (p.originalPrice <= 0 || p.salePrice <= 0 || p.salePrice >= p.originalPrice) continue;
      // Floor, like the store's own badge (49.6% shows as "49%") — never claim more than they do.
      const discountPercent = Math.floor(((p.originalPrice - p.salePrice) / p.originalPrice) * 100);
      if (discountPercent < MIN_DISCOUNT) continue;
      pageDeals++;

      const cat = mapCategory(p.name + " " + p.url);
      try {
        await upsertDeal({
          id: generateId(p.url),
          store: STORE,
          name: p.name,
          brand: null, // from the product page (sportdepot-details); null never erases it
          originalPrice: p.originalPrice,
          salePrice: p.salePrice,
          discountPercent,
          url: p.url,
          imageUrl: p.imageUrl || null,
          gender: "unisex", // never overwrites; sportdepot-details sets it
          categories: cat ? [cat] : [],
        });
        totalDeals++;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`upsert ${p.url}: ${message}`);
        console.error(`Upsert failed for ${p.url}:`, message);
      }
    }

    console.log(`Page ${page}: ${pageDeals} deals at ${MIN_DISCOUNT}%+ (running total ${totalDeals})`);
    // Sorted by discount: nothing qualifying (or a repeat of an earlier page) = done.
    if (pageDeals === 0 || newOnPage === 0) break;
    await sleep(REQUEST_GAP_MS);
  }

  await logScrapeRun(STORE, totalScraped, totalDeals, errors);
  await cleanupStaleProducts(STORE, scrapeStartTime, totalDeals, errors.length === 0 ? totalScraped : 0);

  console.log("\n=== Scraping Complete ===");
  console.log(`Total scraped: ${totalScraped}`);
  console.log(`Deals with ${MIN_DISCOUNT}%+ discount: ${totalDeals}`);
  if (errors.length > 0) console.log(`Errors: ${errors.length}`);

  await disconnect();
}

if (process.argv[1]?.includes("sportdepot.ts") && !process.argv[1]?.includes("details")) {
  scrapeSportDepot().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export { scrapeSportDepot };
