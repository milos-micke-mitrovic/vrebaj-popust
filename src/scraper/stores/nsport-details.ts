import { getDealsForDetailScraping, updateDealDetails, deleteDealByUrl, disconnect, REFRESH_NIGHTLY } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";
import { mapGender } from "../../lib/gender-mapper";
import { parseCartSizes, type CartSizes } from "./cart-sizes";

const STORE = "nsport" as const;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchProductDetails(url: string): Promise<CartSizes> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "sr-RS,sr;q=0.9,en;q=0.8",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();

    return parseCartSizes(html);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to fetch: ${message}`);
  }
}

async function scrapeNSportDetails(): Promise<void> {
  console.log("Starting N-Sport detail scraper (fast HTTP mode)...");

  const deals = await getDealsForDetailScraping(STORE, REFRESH_NIGHTLY);
  console.log(`Found ${deals.length} deals without details`);

  if (deals.length === 0) {
    console.log("No deals to process");
    await disconnect();
    return;
  }

  let processed = 0;
  let updated = 0;
  let errors = 0;
  const startTime = Date.now();

  for (const deal of deals) {
    const progress = `[${processed + 1}/${deals.length}]`;

    try {
      const details = await fetchProductDetails(deal.url);

      // Extract category and gender from product name
      const cat = mapCategory(deal.name);
      const gender = mapGender(deal.name);

      if (details.sizes.length === 0) {
        if (!details.soldOut) throw new Error("no size picker found (markup changed?) - skipped");
        if (cat && (cat.startsWith("obuca/") || cat.startsWith("odeca/"))) {
          await deleteDealByUrl(deal.url);
          console.log(`${progress} ✗ ${deal.name.substring(0, 40)}... | Deleted (no sizes available)`);
          continue;
        }
      }

      await updateDealDetails(deal.url, {
        sizes: details.sizes,
        stockLeft: details.stockLeft,
        ...(cat && { categories: [cat] }),
        ...(gender && { gender }),
      });
      updated++;
      console.log(`${progress} ✓ ${deal.name.substring(0, 40)}... | sizes: ${details.sizes.join(", ")} | cat: ${cat || "none"} | gender: ${gender || "unknown"}`);

      processed++;

      // Polite delay: 500-1000ms between requests
      await sleep(500 + Math.random() * 500);

    } catch (err) {
      errors++;
      const message = err instanceof Error ? err.message : String(err);
      console.error(`${progress} ✗ ${deal.name.substring(0, 40)}... | ${message}`);

      // Longer delay after error
      await sleep(2000);
    }

    // Progress report every 100 products
    if (processed % 100 === 0) {
      const elapsed = (Date.now() - startTime) / 1000;
      const rate = processed / elapsed;
      const remaining = (deals.length - processed) / rate;
      console.log(`\n--- Progress: ${processed}/${deals.length} | Rate: ${rate.toFixed(1)}/sec | ETA: ${(remaining / 60).toFixed(1)} min ---\n`);
    }
  }

  const totalTime = (Date.now() - startTime) / 1000;

  console.log("\n=== Detail Scraping Complete ===");
  console.log(`Processed: ${processed}`);
  console.log(`Updated with sizes: ${updated}`);
  console.log(`Errors: ${errors}`);
  console.log(`Total time: ${(totalTime / 60).toFixed(1)} minutes`);
  console.log(`Average rate: ${(processed / totalTime).toFixed(2)} products/second`);

  await disconnect();
}

// Run if executed directly
if (process.argv[1]?.includes('nsport-details.ts')) {
  scrapeNSportDetails().catch(console.error);
}

export { scrapeNSportDetails };
