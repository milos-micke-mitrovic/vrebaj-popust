import { createHash } from "crypto";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import type { Browser, Page } from "puppeteer";
import { upsertDeal, logScrapeRun, disconnect, cleanupStaleProducts, Store } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";

puppeteer.use(StealthPlugin());

const STORE: Store = "buzz";
const BASE_URL = "https://www.buzzsneakers.rs";
// The whole catalogue sorted by discount, 100 per page. The buzz-sale-{men,women,kids}
// sections missed ~40% of the site's 50%+ items (Dec 2026), so crawl the sorted catalogue
// and stop at the first page with nothing at MIN_DISCOUNT. Gender comes from the
// product page's "Pol" spec in buzz-details.
const LISTING_URL = (page: number) =>
  `${BASE_URL}/proizvodi${page > 1 ? `/page-${page}` : ""}?sort=justDiscountByPriceDesc&limit=100`;
const MAX_PAGES = 15;
const MIN_DISCOUNT = 50;

interface RawProduct {
  name: string;
  originalPrice: string;
  salePrice: string;
  url: string;
  imageUrl: string;
  brand: string | null;
  discountPercent: number | null;
}

function parsePrice(priceStr: string): number {
  if (!priceStr) return 0;
  const cleaned = priceStr
    .replace(/RSD|din|€|\s|&nbsp;/gi, "")
    .trim()
    .replace(/\./g, "")
    .replace(",", ".");
  const price = parseFloat(cleaned);
  return isNaN(price) ? 0 : Math.round(price);
}

function calcDiscount(original: number, sale: number): number {
  if (original <= 0 || sale <= 0) return 0;
  return Math.round(((original - sale) / original) * 100);
}

function generateId(url: string): string {
  // Use URL path only (without domain) for deterministic IDs, plus a short hash
  // of the full URL so long slugs that collide at the truncation boundary stay
  // unique — otherwise the unique-id constraint aborts the run (Prisma P2002).
  const pathOnly = url
    .replace(/https?:\/\/[^\/]+/, "")  // Remove domain completely
    .replace(/\.html?$/i, "")  // Remove .html or .htm extension
    .replace(/[^a-zA-Z0-9]/g, "-")
    .replace(/-+/g, "-")  // Collapse multiple dashes
    .replace(/^-|-$/g, "")  // Trim leading/trailing dashes
    .slice(0, 70);
  const hash = createHash("md5").update(url).digest("hex").slice(0, 8);
  return `${STORE}-${pathOnly}-${hash}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


async function launchBrowser(): Promise<Browser> {
  return puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-blink-features=AutomationControlled",
    ],
  }) as Promise<Browser>;
}

async function extractProducts(page: Page): Promise<RawProduct[]> {
  return page.evaluate(`
    (function() {
      var results = [];
      var items = document.querySelectorAll('.product-item[data-productid]');

      items.forEach(function(el) {
        // Get data from data attributes
        var name = el.dataset.productname || '';
        var brand = el.dataset.productbrand || null;
        var salePrice = el.dataset.productprice || '';

        // Buzz has stacked discounts - need to get the ORIGINAL price (highest one)
        // prev-price-third is the original price before all discounts
        var originalPrice = '';
        var prevPriceThird = el.querySelector('.prev-price.prev-old-price, .prev-price-third, .prev-price.prev-price-third');
        if (prevPriceThird) {
          originalPrice = prevPriceThird.textContent.trim().replace(/RSD/gi, '').trim();
        }
        // Fallback to data attribute if not found
        if (!originalPrice) {
          originalPrice = el.dataset.productprevprice || '';
        }

        // Don't use data-productdiscount as it only shows partial discount
        // We'll calculate the real discount from prices
        var discountPercent = null;

        // Get product link - check for all product types
        var linkEl = el.querySelector('.img-wrapper a[href]');
        if (!linkEl) {
          linkEl = el.querySelector('a[href*="buzzsneakers.rs/"]');
        }
        var url = linkEl ? linkEl.href : '';

        // Get image
        var imgEl = el.querySelector('img');
        var imageUrl = '';
        if (imgEl) {
          // Images are lazy-loaded: the real URL is in data-original-img until scrolled into view
          imageUrl = imgEl.dataset.originalImg || imgEl.src || '';
          if (imageUrl.startsWith('//')) {
            imageUrl = 'https:' + imageUrl;
          } else if (imageUrl.startsWith('/')) {
            imageUrl = 'https://www.buzzsneakers.rs' + imageUrl;
          }
        }

        if (name && url) {
          results.push({
            name: name.trim(),
            originalPrice: originalPrice,
            salePrice: salePrice,
            url: url,
            imageUrl: imageUrl,
            brand: brand,
            discountPercent: discountPercent
          });
        }
      });

      return results;
    })()
  `) as Promise<RawProduct[]>;
}

async function scrapeBuzz(): Promise<void> {
  const errors: string[] = [];
  const seenUrls = new Set<string>();
  let totalScraped = 0;
  let totalDeals = 0;
  const scrapeStartTime = new Date(); // Track when scrape started for cleanup

  console.log("Starting Buzz Sneakers scraper (catalogue sorted by discount)...");
  console.log(`Min discount: ${MIN_DISCOUNT}%`);

  const browser = await launchBrowser();

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

    for (let pageNum = 1; pageNum <= MAX_PAGES; pageNum++) {
      const url = LISTING_URL(pageNum);
      console.log(`\n=== Page ${pageNum}: ${url} ===`);

      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
        try {
          await page.waitForSelector(".product-item[data-productid]", { timeout: 15000 });
        } catch {
          console.log("Product grid not found");
        }

        const products = await extractProducts(page);
        console.log(`Found ${products.length} products`);
        if (products.length === 0) break;
        if (pageNum === 1) console.log("Sample product:", JSON.stringify(products[0], null, 2));

        let pageDeals = 0;
        for (const product of products) {
          if (seenUrls.has(product.url)) continue;
          seenUrls.add(product.url);
          totalScraped++;

          const originalPrice = parsePrice(product.originalPrice);
          const salePrice = parsePrice(product.salePrice);
          if (originalPrice <= 0 || salePrice <= 0) continue;
          if (salePrice >= originalPrice) continue;

          const discountPercent = product.discountPercent || calcDiscount(originalPrice, salePrice);
          if (discountPercent < MIN_DISCOUNT) continue;
          pageDeals++;

          const cat = mapCategory(product.name + " " + product.url);
          // Per-deal guard: one malformed product must not abort the run.
          try {
            await upsertDeal({
              id: generateId(product.url),
              store: STORE,
              name: product.name,
              brand: product.brand,
              originalPrice,
              salePrice,
              discountPercent,
              url: product.url,
              imageUrl: product.imageUrl,
              // "unisex" never overwrites a stored gender; buzz-details sets it from "Pol".
              gender: "unisex",
              categories: cat ? [cat] : [],
            });
            totalDeals++;
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            errors.push(`upsert ${product.url}: ${message}`);
            console.error(`Upsert failed for ${product.url}:`, message);
          }
        }

        console.log(`Page ${pageNum}: ${pageDeals} deals at ${MIN_DISCOUNT}%+ (running total ${totalDeals})`);
        // Sorted by discount: a page with nothing qualifying means we're past the sale.
        if (pageDeals === 0) break;

        await sleep(1500 + Math.random() * 1500);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`page ${pageNum}: ${message}`);
        console.error(`Error on page ${pageNum}:`, message);
        break;
      }
    }
  } finally {
    await browser.close();
  }

  // Log scrape run
  await logScrapeRun(STORE, totalScraped, totalDeals, errors);

  // Clean up stale products (only if we found enough products)
  await cleanupStaleProducts(STORE, scrapeStartTime, totalDeals, errors.length === 0 ? totalScraped : 0);

  console.log("\n=== Scraping Complete ===");
  console.log(`Total scraped: ${totalScraped}`);
  console.log(`Deals with ${MIN_DISCOUNT}%+ discount: ${totalDeals}`);
  if (errors.length > 0) {
    console.log(`Errors: ${errors.length}`);
  }

  await disconnect();
}

// Run if executed directly
if (process.argv[1]?.includes('buzz.ts') && !process.argv[1]?.includes('details')) {
  scrapeBuzz().catch(console.error);
}

export { scrapeBuzz };
