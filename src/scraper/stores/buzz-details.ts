import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import type { Browser, Page } from "puppeteer";
import { getDealsForDetailScraping, updateDealDetails, deleteDealByUrl, disconnect } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";
import { mapGender } from "../../lib/gender-mapper";

puppeteer.use(StealthPlugin());

const STORE = "buzz" as const;

// Resumable time budget: stop before the workflow step times out; the next run picks up
// the rest (getDealsForDetailScraping only returns deals still missing details). Mirrors
// the djaksport details scraper.
const MAX_RUNTIME_MS = 40 * 60 * 1000;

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

interface ProductDetails {
  sizes: string[];
  pol: string;
  // False when the page has no size picker at all (markup changed, e.g. a move to
  // NBSHOP 7 like Sport Vision did) — then "no sizes" can't be trusted to mean sold out.
  hasSizeList: boolean;
}

async function extractProductDetails(page: Page): Promise<ProductDetails> {
  return page.evaluate(`
    (function() {
      var result = {
        sizes: [],
        pol: '',
        hasSizeList: !!document.querySelector('.product-attributes li, li[data-productsize-name], [class*="nb-product-size-list"]')
      };

      // Gender from the spec table row <tr class="attr-pol"><td>Pol</td><td>Za žene</td></tr>
      var polCell = document.querySelector('tr.attr-pol td:nth-child(2)');
      if (polCell) result.pol = (polCell.textContent || '').trim();

      // Extract sizes from Buzz size selector
      // Buzz uses: <li data-productsize-name="5-" class="ease">38 2/3</li>
      // data-productsize-name has US sizes, text content has EU sizes — we want EU
      // Out of stock sizes have class "disabled"
      var sizeElements = document.querySelectorAll('li[data-productsize-name]:not(.disabled)');
      sizeElements.forEach(function(el) {
        var size = el.textContent.trim() || '';
        if (size && !result.sizes.includes(size)) {
          result.sizes.push(size);
        }
      });

      return result;
    })()
  `) as Promise<ProductDetails>;
}

async function scrapeBuzzDetails(): Promise<void> {
  console.log("Starting Buzz Sneakers detail scraper...");

  const deals = await getDealsForDetailScraping(STORE);
  console.log(`Found ${deals.length} deals without details`);

  if (deals.length === 0) {
    console.log("No deals to process");
    await disconnect();
    return;
  }

  const browser = await launchBrowser();
  const startTime = Date.now();
  let processed = 0;
  let errors = 0;

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

    for (const deal of deals) {
      if (Date.now() - startTime > MAX_RUNTIME_MS) {
        console.log(`\nTime budget reached after ${processed}/${deals.length}; remaining deals will be processed on the next run.`);
        break;
      }

      console.log(`\n[${processed + 1}/${deals.length}] ${deal.name}`);
      console.log(`  URL: ${deal.url}`);

      try {
        // domcontentloaded, not networkidle2: Buzz's sizes are in the server-rendered
        // HTML (data-productsize-name attributes), so waiting for the network to go idle
        // just burned 15-30s/product. Matches the djaksport details scraper.
        await page.goto(deal.url, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });

        await sleep(1200 + Math.random() * 800);

        const details = await extractProductDetails(page);

        // Extract category using shared mapper
        const cat = mapCategory(deal.name + " " + deal.url);
        const categories = cat ? [cat] : [];

        console.log(`  Sizes: ${details.sizes.length > 0 ? details.sizes.join(", ") : "none"}`);
        console.log(`  Categories: ${categories.join(", ") || "none (keeping existing)"}`);
        const gender = details.pol ? mapGender(details.pol) : null;
        console.log(`  Gender: ${gender || "not detected"}${details.pol ? ` (Pol: ${details.pol})` : ""}`);

        if (details.sizes.length === 0 && !details.hasSizeList) {
          errors++;
          console.log(`  ⚠ No size picker found (markup changed?) — skipped`);
          continue;
        }

        if (details.sizes.length === 0) {
          if (cat && (cat.startsWith("obuca/") || cat.startsWith("odeca/"))) {
            await deleteDealByUrl(deal.url);
            console.log(`  ✗ Deleted (no sizes available)`);
            continue;
          }
        }

        // Gender comes from "Pol" here: the listing crawls the whole catalogue, which
        // has no men/women sections. Only update categories/gender when found.
        await updateDealDetails(deal.url, {
          sizes: details.sizes,
          ...(categories.length > 0 && { categories }),
          ...(gender && { gender }),
        });

        processed++;
        console.log(`  ✓ Updated`);

        await sleep(800 + Math.random() * 700);

      } catch (err) {
        errors++;
        const message = err instanceof Error ? err.message : String(err);
        console.error(`  ✗ Error: ${message}`);
      }
    }
  } finally {
    await browser.close();
  }

  console.log("\n=== Detail Scraping Complete ===");
  console.log(`Processed: ${processed}`);
  console.log(`Errors: ${errors}`);

  await disconnect();
}

// Run if executed directly
if (process.argv[1]?.includes('buzz-details.ts')) {
  scrapeBuzzDetails().catch(console.error);
}

export { scrapeBuzzDetails };
