import { createHash } from "crypto";
import { JSDOM } from "jsdom";
import { upsertDeal, logScrapeRun, disconnect, cleanupStaleProducts, Store } from "../db-writer";
import { extractBrandFromName } from "../../lib/brand-utils";
import { mapCategory } from "../../lib/category-mapper";

/**
 * Extra Sports (NBSHOP 5, same platform as Buzz). No Cloudflare, so plain fetch works
 * from GitHub Actions. We crawl the whole catalogue sorted by discount (100 per page)
 * and stop at the first page with nothing at MIN_DISCOUNT — immune to the seasonal
 * sale slug ("sezonsko-snizenje") rotating. Gender comes from "Pol" in the details pass.
 */
const STORE: Store = "extrasports";
const BASE_URL = "https://www.extrasports.com";
const LISTING_URL = (page: number) =>
  `${BASE_URL}/SRB_rs/proizvodi${page > 1 ? `/page-${page}` : ""}?sort=justDiscountByPriceDesc&limit=100`;
const MIN_DISCOUNT = 50;
const MAX_PAGES = 40;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

interface Product {
  name: string;
  brand: string | null;
  url: string;
  imageUrl: string;
  originalPrice: number;
  salePrice: number;
}

function parsePrice(priceStr: string | undefined): number {
  if (!priceStr) return 0;
  const cleaned = priceStr.replace(/RSD|din|\s/gi, "").replace(/\./g, "").replace(",", ".");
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

async function fetchHtml(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "sr,en;q=0.9" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt >= 3) throw err;
      await sleep(3000 * attempt);
    }
  }
}

function parseListing(html: string): Product[] {
  const doc = new JSDOM(html).window.document;
  const products: Product[] = [];
  for (const el of Array.from(doc.querySelectorAll(".product-item[data-productid]")) as HTMLElement[]) {
    const name = (el.dataset.productname || "").trim();
    const link = el.querySelector(".img-wrapper a[href], a.product-link[href]");
    const url = link?.getAttribute("href") || "";
    if (!name || !url) continue;
    // Shown old price ("prev-old-price") first, like Buzz, in case a stacked discount appears.
    const oldText = el.querySelector(".prev-old-price")?.textContent;
    const img = el.querySelector("img");
    let imageUrl = img?.getAttribute("data-original-img") || img?.getAttribute("src") || "";
    if (imageUrl.startsWith("/")) imageUrl = BASE_URL + imageUrl;
    products.push({
      name,
      brand: el.dataset.productbrand?.trim() || null,
      url,
      imageUrl,
      originalPrice: parsePrice(oldText) || parsePrice(el.dataset.productprevprice),
      salePrice: parsePrice(el.dataset.productprice),
    });
  }
  return products;
}

async function scrapeExtraSports(): Promise<void> {
  const errors: string[] = [];
  const seen = new Set<string>();
  let totalScraped = 0;
  let totalDeals = 0;
  const scrapeStartTime = new Date();

  console.log("Starting Extra Sports scraper (catalogue sorted by discount)...");

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = LISTING_URL(page);
    console.log(`\n=== Page ${page}: ${url} ===`);
    let products: Product[];
    try {
      products = parseListing(await fetchHtml(url));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`page ${page}: ${message}`);
      console.error(`Error on page ${page}:`, message);
      break;
    }
    console.log(`Found ${products.length} products`);
    if (products.length === 0) {
      if (page === 1) errors.push("listing returned no products (markup or URL changed?)");
      break;
    }
    if (page === 1) console.log("Sample product:", JSON.stringify(products[0], null, 2));

    let pageDeals = 0;
    for (const p of products) {
      if (seen.has(p.url)) continue;
      seen.add(p.url);
      totalScraped++;
      if (p.originalPrice <= 0 || p.salePrice <= 0 || p.salePrice >= p.originalPrice) continue;
      const discountPercent = Math.round(((p.originalPrice - p.salePrice) / p.originalPrice) * 100);
      if (discountPercent < MIN_DISCOUNT) continue;
      pageDeals++;

      const cat = mapCategory(p.name + " " + p.url);
      try {
        await upsertDeal({
          id: generateId(p.url),
          store: STORE,
          name: p.name,
          brand: extractBrandFromName(p.name) || p.brand,
          originalPrice: p.originalPrice,
          salePrice: p.salePrice,
          discountPercent,
          url: p.url,
          imageUrl: p.imageUrl || null,
          // "unisex" never overwrites a stored gender; extrasports-details sets it from "Pol".
          gender: "unisex",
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
    // Sorted by discount: a page with nothing qualifying means we're past the sale.
    if (pageDeals === 0) break;
    await sleep(1500 + Math.random() * 1000);
  }

  await logScrapeRun(STORE, totalScraped, totalDeals, errors);
  await cleanupStaleProducts(STORE, scrapeStartTime, totalDeals, errors.length === 0 ? totalScraped : 0);

  console.log("\n=== Scraping Complete ===");
  console.log(`Total scraped: ${totalScraped}`);
  console.log(`Deals with ${MIN_DISCOUNT}%+ discount: ${totalDeals}`);
  if (errors.length > 0) console.log(`Errors: ${errors.length}`);

  await disconnect();
}

if (process.argv[1]?.includes("extrasports.ts") && !process.argv[1]?.includes("details")) {
  scrapeExtraSports().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export { scrapeExtraSports, parseListing };
