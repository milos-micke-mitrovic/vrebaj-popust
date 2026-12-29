import { createHash } from "crypto";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import type { Browser, Page } from "puppeteer";
import { upsertDeal, logScrapeRun, disconnect, cleanupStaleProducts, Store } from "../db-writer";

puppeteer.use(StealthPlugin());

const STORE: Store = "sportvision";
const BASE_URL = "https://www.sportvision.rs";
// Outlet page with pagination - /page-1, /page-2, etc.
const OUTLET_URL = `${BASE_URL}/proizvodi/outlet-ponuda`;
const MIN_DISCOUNT = 50;
const MAX_PAGES = 200;

interface RawProduct {
  name: string;
  originalPrice: number;
  salePrice: number;
  url: string;
  imageUrl: string;
  brand: string | null;
  discountPercent: number;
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
  // Hash suffix prevents id-collision when two different URLs share the first
  // ~70 chars of slug — same root cause that broke nsport upserts daily.
  const pathOnly = url
    .replace(/https?:\/\/[^\/]+/, "")
    .replace(/\.html?$/i, "")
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

async function fetchPageProducts(page: Page, pageNum: number): Promise<{ products: RawProduct[]; hasMore: boolean }> {
  const url = `${OUTLET_URL}/page-${pageNum}`;

  const result = await page.evaluate(`
    (async function() {
      try {
        const response = await fetch('${url}', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Accept': 'text/html, */*',
            'X-Requested-With': 'XMLHttpRequest',
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        });

        if (!response.ok) {
          return { products: [], hasMore: false };
        }

        var html = await response.text();

        // Parse the HTML
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        var results = [];
        // Product cards carry their data in data-product* attributes (the
        // wrapper class changed in the Dec 2026 NBSHOP 7 redesign, so don't key on it)
        var items = doc.querySelectorAll('[data-productname][data-productprice]');

        items.forEach(function(container) {
          // Use data attributes directly - most reliable source
          var name = container.dataset.productname || '';
          var brand = container.dataset.productbrand || null;
          // Outlet items often stack an extra discount ("Popust 38% + 10%"). The
          // data-productprice attribute is the price BEFORE that extra cut, so read
          // the shown final price (.nb-price-sale) and the "Stara cena" (.nb-price-old).
          var saleEl = container.querySelector('.nb-price-sale .nbf-price-value');
          var oldEl = container.querySelector('.nb-price-old .nbf-price-value');
          var salePrice = (saleEl && saleEl.textContent.trim()) || container.dataset.productprice || '';
          var originalPrice = (oldEl && oldEl.textContent.trim()) || container.dataset.productprevprice || '';
          var discountPercent = parseInt(container.dataset.productdiscount, 10) || 0;

          // Get URL from product link
          var linkEl = container.querySelector('a[href*="sportvision.rs/"][title]') || container.querySelector('a[href]');
          var url = linkEl ? linkEl.href : '';

          // Get image - look for actual product image, not status icons
          var imgEl = container.querySelector('img.nb-img') || container.querySelector('img');
          var imageUrl = '';
          if (imgEl) {
            imageUrl = imgEl.src || imgEl.dataset.src || '';
            // Skip status/placeholder images
            if (imageUrl.includes('status.svg') || imageUrl.includes('placeholder')) {
              imageUrl = '';
            }
          }
          if (imageUrl && imageUrl.startsWith('/')) {
            imageUrl = 'https://www.sportvision.rs' + imageUrl;
          }

          // Filter out invalid names
          if (name === 'Detaljnije' || name === 'Dodaj u korpu' || name === 'Uporedi' || name.length < 3) {
            name = '';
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

        // Check if there are more pages - look for next page link or load more
        var hasMore = results.length > 0;

        return { products: results, hasMore: hasMore };
      } catch (err) {
        console.error('Fetch error:', err);
        return { products: [], hasMore: false };
      }
    })()
  `) as { products: Array<{ name: string; originalPrice: string; salePrice: string; url: string; imageUrl: string; brand: string | null; discountPercent: number }>; hasMore: boolean };

  // Parse prices and convert to RawProduct
  const products: RawProduct[] = result.products.map(p => {
    const original = parsePrice(p.originalPrice);
    const sale = parsePrice(p.salePrice);
    // data-productdiscount is only the stacked extra % (e.g. the "+10%"), not the
    // total markdown, so compute from the prices and keep it only as a fallback.
    const discount = calcDiscount(original, sale) || p.discountPercent;
    return {
      name: p.name,
      originalPrice: original,
      salePrice: sale,
      url: p.url,
      imageUrl: p.imageUrl,
      brand: p.brand,
      discountPercent: discount,
    };
  });

  return { products, hasMore: result.hasMore };
}

async function scrapeSportVision(): Promise<void> {
  const errors: string[] = [];
  const seenUrls = new Set<string>();
  let totalScraped = 0;
  let totalDeals = 0;
  const scrapeStartTime = new Date();

  console.log("Starting SportVision scraper with POST pagination...");
  console.log(`Scraping outlet: ${OUTLET_URL}/page-N`);
  console.log(`Min discount: ${MIN_DISCOUNT}%`);

  const browser = await launchBrowser();

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

    // First visit the main page to establish cookies/session
    console.log("Loading main page to establish session...");
    try {
      await page.goto(OUTLET_URL, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });
      await sleep(2000);
    } catch {
      console.log("Initial page load timed out, trying pagination anyway...");
    }

    // Paginate through all pages
    let currentPage = 1;
    let consecutiveEmpty = 0;

    while (currentPage <= MAX_PAGES && consecutiveEmpty < 3) {
      console.log(`\n=== Page ${currentPage} ===`);

      try {
        const { products, hasMore } = await fetchPageProducts(page, currentPage);
        console.log(`Found ${products.length} products`);

        if (products.length === 0) {
          consecutiveEmpty++;
          if (consecutiveEmpty >= 3) {
            console.log("No more products after 3 empty pages, stopping");
            break;
          }
        } else {
          consecutiveEmpty = 0;
        }

        if (currentPage === 1 && products.length > 0) {
          console.log("Sample product:", JSON.stringify(products[0], null, 2));
        }

        for (const product of products) {
          if (seenUrls.has(product.url)) continue;
          seenUrls.add(product.url);

          totalScraped++;

          if (product.salePrice <= 0 || product.originalPrice <= 0) continue;
          if (product.salePrice >= product.originalPrice) continue;

          if (product.discountPercent >= MIN_DISCOUNT) {
            // Per-deal guard: a single malformed product must not abort the run
            // via the page-level catch, which would truncate the catalogue.
            try {
              await upsertDeal({
                id: generateId(product.url),
                store: STORE,
                name: product.name,
                brand: product.brand,
                originalPrice: product.originalPrice,
                salePrice: product.salePrice,
                discountPercent: product.discountPercent,
                url: product.url,
                imageUrl: product.imageUrl,
                gender: "unisex",
              });
              totalDeals++;
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              errors.push(`upsert ${product.url}: ${message}`);
              console.error(`Upsert failed for ${product.url}:`, message);
            }
          }
        }

        console.log(`Running total: ${totalDeals} deals (${totalScraped} scraped)`);

        if (!hasMore) {
          console.log("No more products indicated");
          break;
        }

        currentPage++;
        await sleep(500 + Math.random() * 500);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`page ${currentPage}: ${message}`);
        console.error(`Error on page ${currentPage}:`, message);
        consecutiveEmpty++;
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    errors.push(message);
    console.error("Error:", message);
  } finally {
    await browser.close();
  }

  await logScrapeRun(STORE, totalScraped, totalDeals, errors);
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
if (process.argv[1]?.includes('sportvision.ts') && !process.argv[1]?.includes('details')) {
  scrapeSportVision().catch(console.error);
}

export { scrapeSportVision };
