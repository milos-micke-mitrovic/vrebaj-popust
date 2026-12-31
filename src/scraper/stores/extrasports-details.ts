import { JSDOM } from "jsdom";
import { getDealsForDetailScraping, updateDealDetails, deleteDealByUrl, disconnect } from "../db-writer";
import type { Gender } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";
import { mapGender } from "../../lib/gender-mapper";

const STORE = "extrasports" as const;
const MAX_RUNTIME_MS = 40 * 60 * 1000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

interface ProductDetails {
  sizes: string[];
  gender: Gender | null;
  categories: string[];
  // False when the page has no size picker at all (markup changed) — then "no sizes"
  // can't be trusted to mean sold out.
  hasSizeList: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractProductDetails(html: string): ProductDetails {
  const doc = new JSDOM(html).window.document;
  const result: ProductDetails = { sizes: [], gender: null, categories: [], hasSizeList: false };

  // NBSHOP 5 size list: <li data-productsize-name="..."> per size; sold-out ones are .disabled.
  const sizeItems = doc.querySelectorAll("li[data-productsize-name]");
  result.hasSizeList = sizeItems.length > 0 || !!doc.querySelector(".product-attributes li");
  for (const li of Array.from(sizeItems) as Element[]) {
    if (li.classList.contains("disabled")) continue;
    // Each box holds <span class="original-size">US</span><span class="eur-size">EU</span>
    // <span class="cm-size">; we show EU sizes, falling back to the plain size name.
    // Kids' clothing puts months ("18-24m.") in the EU box, so take it only when numeric.
    const eu = li.querySelector(".eur-size")?.textContent?.trim();
    const original = li.querySelector(".original-size")?.textContent?.trim() || li.getAttribute("data-productsize-name")?.trim();
    const size = eu && /^\d+([.,]\d+| ?[12]\/3)?$/.test(eu) ? eu : original || eu;
    if (size && !result.sizes.includes(size)) result.sizes.push(size);
  }

  // Spec table: <tr class="attr-pol"><td>Pol</td><td>Za dečake</td></tr>
  const pol = doc.querySelector("tr.attr-pol td:nth-child(2)")?.textContent?.trim();
  if (pol) result.gender = mapGender(pol);

  // Category from the spec table's "Kategorija" row, falling back to breadcrumbs.
  const kategorija = (Array.from(doc.querySelectorAll(".product-attrbite-table tr")) as Element[]).find(
    (tr) => tr.querySelector("td")?.textContent?.trim().toLowerCase() === "kategorija"
  );
  const catTexts = [
    kategorija?.querySelectorAll("td")[1]?.textContent?.trim() || "",
    ...(Array.from(doc.querySelectorAll(".breadcrumb a")) as Element[]).map((a) => a.textContent?.trim() || ""),
  ];
  for (const t of catTexts) {
    const cat = t ? mapCategory(t) : null;
    if (cat && !result.categories.includes(cat)) result.categories.push(cat);
    if (result.categories.length > 0) break;
  }

  return result;
}

async function scrapeExtraSportsDetails(): Promise<void> {
  console.log("Starting Extra Sports detail scraper...");
  const deals = await getDealsForDetailScraping(STORE);
  console.log(`Found ${deals.length} deals without details`);

  const startTime = Date.now();
  let processed = 0;
  let errors = 0;

  for (const deal of deals) {
    if (Date.now() - startTime > MAX_RUNTIME_MS) {
      console.log(`\nTime budget reached after ${processed}/${deals.length}; the rest go next run.`);
      break;
    }
    console.log(`\n[${processed + errors + 1}/${deals.length}] ${deal.name}`);

    try {
      const res = await fetch(deal.url, { headers: { "User-Agent": UA, "Accept-Language": "sr,en;q=0.9" } });
      if (res.status === 404) {
        await deleteDealByUrl(deal.url);
        console.log("  ✗ Deleted (product page gone)");
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const details = extractProductDetails(await res.text());
      const cat = details.categories[0] || mapCategory(deal.name + " " + deal.url);
      console.log(`  Sizes: ${details.sizes.join(", ") || "none"} | Gender: ${details.gender || "?"} | Category: ${cat || "?"}`);

      if (details.sizes.length === 0 && !details.hasSizeList) {
        errors++;
        console.log("  ⚠ No size picker found (markup changed?) — skipped");
        continue;
      }
      if (details.sizes.length === 0 && cat && (cat.startsWith("obuca/") || cat.startsWith("odeca/"))) {
        await deleteDealByUrl(deal.url);
        console.log("  ✗ Deleted (no sizes available)");
        continue;
      }

      await updateDealDetails(deal.url, {
        sizes: details.sizes,
        ...(details.categories.length > 0 && { categories: details.categories }),
        ...(details.gender && { gender: details.gender }),
      });
      processed++;
      await sleep(400 + Math.random() * 400);
    } catch (err) {
      errors++;
      console.error(`  ✗ Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log("\n=== Detail Scraping Complete ===");
  console.log(`Processed: ${processed}`);
  console.log(`Errors: ${errors}`);
  await disconnect();
}

if (process.argv[1]?.includes("extrasports-details.ts")) {
  scrapeExtraSportsDetails().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export { scrapeExtraSportsDetails };
