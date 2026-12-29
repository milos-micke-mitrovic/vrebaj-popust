import { JSDOM } from "jsdom";
import { getDealsForDetailScraping, updateDealDetails, deleteDealByUrl, disconnect, REFRESH_NIGHTLY, Gender } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";
import { mapGender } from "../../lib/gender-mapper";

const STORE = "sportvision" as const;

interface ProductDetails {
  sizes: string[];
  stockLeft: number | null; // pieces left across the in-stock sizes; null = page does not say
  categories: string[];
  gender: Gender | null;
  // False when the page has no size picker at all — i.e. the markup changed and
  // "no sizes" can't be trusted to mean sold out.
  hasSizeList: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchProductPage(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "sr,en;q=0.9",
      },
    });

    if (!response.ok) {
      console.log(`  HTTP ${response.status}`);
      return null;
    }

    return await response.text();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`  Fetch error: ${message}`);
    return null;
  }
}

function extractProductDetails(html: string): ProductDetails {
  const dom = new JSDOM(html);
  const doc = dom.window.document;

  const result: ProductDetails = {
    sizes: [],
    stockLeft: null,
    categories: [],
    gender: null,
    hasSizeList: false,
  };

  // Sizes (NBSHOP 7 markup, Dec 2026): each size is a [data-productsize-name]
  // box in .nb-product-size-list-*; out-of-stock sizes carry .disabled. Only the
  // first list is read — the "change size" modal repeats the same boxes.
  const sizeList = doc.querySelector('[class*="nb-product-size-list"]');
  result.hasSizeList = !!sizeList;
  if (sizeList) {
    // Stock sits outside the boxes, as data-combination-quantity-<combid>="3.0000".
    const stock = new Map(
      [...html.matchAll(/data-combination-quantity-(\d+)="(\d+)/g)].map((m) => [m[1], parseInt(m[2], 10)])
    );
    let stockLeft: number | null = 0;
    for (const el of sizeList.querySelectorAll('[data-productsize-name]:not(.disabled)')) {
      // data-filter_sizeName_value is the plain "Veličina" (EU for shoes);
      // data-productsize-name is US for shoes, so it's only a fallback.
      const size = (el.getAttribute('data-filter_sizeName_value') || el.getAttribute('data-productsize-name'))?.trim();
      if (size && !result.sizes.includes(size)) {
        result.sizes.push(size);
        const pieces = stock.get(el.getAttribute('data-productsize-combid') || '');
        stockLeft = stockLeft === null || pieces === undefined ? null : stockLeft + pieces;
      }
    }
    if (result.sizes.length > 0) result.stockLeft = stockLeft;
  }

  // Specification grid: rows of <p>label</p><p|a>value</p> ("Pol", "Kategorija").
  for (const row of doc.querySelectorAll('.nb-product-specification-1 .nb-items-wrapper > .nb-item')) {
    const [labelEl, valueEl] = Array.from(row.children) as Element[];
    const label = labelEl?.textContent?.trim().toLowerCase() || "";
    const value = valueEl?.textContent?.trim() || "";
    if (!value) continue;
    if (label === "pol" && !result.gender) {
      result.gender = mapGender(value);
    } else if (label === "kategorija") {
      const category = mapCategory(value);
      if (category && !result.categories.includes(category)) result.categories.push(category);
    }
  }

  // Fallback: extract categories from breadcrumbs
  if (result.categories.length === 0) {
    const breadcrumbs = doc.querySelectorAll('nav[aria-label="breadcrumb"] a');
    for (const el of breadcrumbs) {
      const text = el.textContent?.trim() || "";
      const category = mapCategory(text);
      if (category && !result.categories.includes(category)) {
        result.categories.push(category);
      }
    }
  }

  // Fallback: extract category from URL if not found (e.g., /kopacke/xxx, /patike/xxx)
  if (result.categories.length === 0) {
    const urlMatch = html.match(/og:url[^>]*content="([^"]+)"/i);
    if (urlMatch) {
      const category = mapCategory(urlMatch[1]);
      if (category) {
        result.categories.push(category);
      }
    }
  }

  // Fallback: check URL for gender hints if not found in table
  if (!result.gender) {
    const urlMatch = html.match(/og:url[^>]*content="([^"]+)"/i);
    if (urlMatch) {
      const url = urlMatch[1].toLowerCase();
      if (url.includes('/muskarci') || url.includes('/men')) result.gender = 'muski';
      else if (url.includes('/zene') || url.includes('/women')) result.gender = 'zenski';
      else if (url.includes('/deca') || url.includes('/kids')) result.gender = 'deciji';
    }
  }

  return result;
}

async function scrapeSportVisionDetails(): Promise<void> {
  console.log("Starting SportVision detail scraper (fetch mode)...");

  const deals = await getDealsForDetailScraping(STORE, REFRESH_NIGHTLY);
  console.log(`Found ${deals.length} deals without details`);

  if (deals.length === 0) {
    console.log("No deals to process");
    await disconnect();
    return;
  }

  let processed = 0;
  let errors = 0;

  for (const deal of deals) {
    console.log(`\n[${processed + 1}/${deals.length}] ${deal.name}`);
    console.log(`  URL: ${deal.url}`);

    try {
      const html = await fetchProductPage(deal.url);

      if (!html) {
        errors++;
        continue;
      }

      const details = extractProductDetails(html);
      console.log(`  Sizes: ${details.sizes.length > 0 ? details.sizes.join(", ") : "none"}`);
      console.log(`  Categories: ${details.categories.join(", ") || "none"}`);
      console.log(`  Gender: ${details.gender || "not detected"}`);

      if (details.sizes.length === 0 && !details.hasSizeList) {
        // Unrecognized page markup: skip rather than delete the whole catalogue.
        errors++;
        console.log(`  ⚠ No size picker found (markup changed?) — skipped`);
        continue;
      }

      if (details.sizes.length === 0) {
        const cat = mapCategory(deal.name + " " + deal.url);
        if (cat && (cat.startsWith("obuca/") || cat.startsWith("odeca/"))) {
          await deleteDealByUrl(deal.url);
          console.log(`  ✗ Deleted (no sizes available)`);
          continue;
        }
      }

      // Only update categories/gender if we found values (don't overwrite existing)
      await updateDealDetails(deal.url, {
        sizes: details.sizes,
        stockLeft: details.stockLeft,
        ...(details.categories.length > 0 && { categories: details.categories }),
        ...(details.gender && { gender: details.gender }),
      });

      processed++;
      console.log(`  ✓ Updated`);

      // Small delay between requests to be polite
      await sleep(200 + Math.random() * 300);

    } catch (err) {
      errors++;
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  ✗ Error: ${message}`);
    }
  }

  console.log("\n=== Detail Scraping Complete ===");
  console.log(`Processed: ${processed}`);
  console.log(`Errors: ${errors}`);

  await disconnect();
}

// Run if executed directly
if (process.argv[1]?.includes('sportvision-details.ts')) {
  scrapeSportVisionDetails().catch(console.error);
}

export { scrapeSportVisionDetails, extractProductDetails };
