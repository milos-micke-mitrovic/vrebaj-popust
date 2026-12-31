import { JSDOM } from "jsdom";
import { getDealsForDetailScraping, updateDealDetails, deleteDealByUrl, disconnect } from "../db-writer";
import type { Gender } from "../db-writer";
import { mapCategory } from "../../lib/category-mapper";
import { mapGender } from "../../lib/gender-mapper";
import { fetchSportDepot } from "./sportdepot";

/**
 * Sport Depot product pages carry clean JSON-LD: a ProductGroup (or Product) with
 * brand, a category path ("Outlet - rasprodaja > Zene > Odeca > Ski jakne i pantalone"),
 * and one variant per size with schema.org availability. Requests are spaced 6s apart
 * (robots.txt Crawl-delay: 5; the site 429s faster crawls).
 */
const STORE = "sportdepot" as const;
const REQUEST_GAP_MS = 6000;
const MAX_RUNTIME_MS = 40 * 60 * 1000;

interface LdOffer { availability?: string }
interface LdProduct {
  "@type"?: string;
  name?: string;
  category?: string;
  brand?: { name?: string } | string;
  offers?: LdOffer | LdOffer[];
  hasVariant?: { name?: string; offers?: LdOffer | LdOffer[] }[];
}

interface ProductDetails {
  found: boolean; // false = no product JSON-LD (markup changed) — never delete on that
  brand: string | null;
  sizes: string[];
  hasVariants: boolean;
  gender: Gender | null;
  categories: string[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const inStock = (o: LdOffer | LdOffer[] | undefined) =>
  (Array.isArray(o) ? o : o ? [o] : []).some((x) => /InStock|LimitedAvailability/i.test(x.availability || ""));

export function extractProductDetails(html: string): ProductDetails {
  const doc = new JSDOM(html).window.document;
  const result: ProductDetails = { found: false, brand: null, sizes: [], hasVariants: false, gender: null, categories: [] };

  let product: LdProduct | undefined;
  for (const s of Array.from(doc.querySelectorAll('script[type="application/ld+json"]')) as Element[]) {
    try {
      const data = JSON.parse(s.textContent || "");
      const items: LdProduct[] = Array.isArray(data) ? data : [data];
      product = items.find((x) => x["@type"] === "ProductGroup" || x["@type"] === "Product") || product;
    } catch {
      // ignore malformed blocks
    }
  }
  if (!product) return result;
  result.found = true;

  const brand = typeof product.brand === "string" ? product.brand : product.brand?.name;
  result.brand = brand?.trim() || null;

  // Sizes: variant names end in "(<option label>: <size>)" — the label varies per product
  // ("Veličinu: M", "Size: 32", …), so accept any; keep the in-stock ones.
  const variants = product.hasVariant || [];
  result.hasVariants = variants.length > 0;
  let parsed = 0;
  for (const v of variants) {
    const size = v.name?.match(/\(([^():]+):\s*([^()]+)\)\s*$/)?.[2]?.trim();
    if (size) parsed++;
    if (size && inStock(v.offers) && !result.sizes.includes(size)) result.sizes.push(size);
  }
  // With a single size left there are no variants; the size is only in the option
  // <select>, whose first (empty) option is its label ("Size", "Veličinu", …).
  if (variants.length === 0 && inStock(product.offers)) {
    for (const select of Array.from(doc.querySelectorAll('select[name^="items[product][attributes]"]')) as Element[]) {
      const options = Array.from(select.querySelectorAll("option")) as Element[];
      if (!/size|veli[cč]in/i.test(options[0]?.textContent || "")) continue;
      for (const o of options.slice(1)) {
        const size = o.textContent?.trim();
        if (size && !result.sizes.includes(size)) result.sizes.push(size);
      }
    }
  }
  // Variants exist but none had a readable size: the name format changed, so "no sizes"
  // would wrongly mean sold out. Report it as unrecognized instead (skipped, not deleted).
  if (variants.length > 0 && parsed === 0) result.found = false;

  // "Outlet - rasprodaja > Zene > Odeca > Ski jakne i pantalone": gender from the
  // Muskarci/Zene/Deca segment, category from the most specific segment that maps.
  const path = (product.category || "").split(">").map((p) => p.trim()).filter(Boolean);
  // The name first ("Dečija ski jakna"): the outlet path often has no gender segment.
  for (const seg of [product.name || "", ...path]) {
    const g = mapGender(seg);
    if (g) { result.gender = g; break; }
  }
  // The product name is more specific than the store's combined categories ("Ski jakne i
  // pantalone", "Majice i bluze"), so map it first and fall back to the path.
  for (const text of [product.name || "", ...[...path].reverse()]) {
    const cat = text ? mapCategory(text) : null;
    if (cat) { result.categories.push(cat); break; }
  }
  return result;
}

async function scrapeSportDepotDetails(): Promise<void> {
  console.log("Starting Sport Depot detail scraper...");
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
      const res = await fetchSportDepot(deal.url);
      if (res.status === 404) {
        await deleteDealByUrl(deal.url);
        console.log("  ✗ Deleted (product page gone)");
      } else if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      } else {
        const d = extractProductDetails(await res.text());
        const cat = d.categories[0] || mapCategory(deal.name + " " + deal.url);
        console.log(`  Brand: ${d.brand || "?"} | Sizes: ${d.sizes.join(", ") || "none"} | Gender: ${d.gender || "?"} | Category: ${cat || "?"}`);

        if (!d.found) {
          errors++;
          console.log("  ⚠ No product JSON-LD (markup changed?) — skipped");
        } else if (d.hasVariants && d.sizes.length === 0) {
          // Has a size picker but every size is out of stock.
          await deleteDealByUrl(deal.url);
          console.log("  ✗ Deleted (no sizes available)");
        } else {
          await updateDealDetails(deal.url, {
            sizes: d.sizes,
            ...(d.brand && { brand: d.brand }),
            ...(d.categories.length > 0 && { categories: d.categories }),
            ...(d.gender && { gender: d.gender }),
          });
          processed++;
        }
      }
    } catch (err) {
      errors++;
      console.error(`  ✗ Error: ${err instanceof Error ? err.message : String(err)}`);
    }
    await sleep(REQUEST_GAP_MS);
  }

  console.log("\n=== Detail Scraping Complete ===");
  console.log(`Processed: ${processed}`);
  console.log(`Errors: ${errors}`);
  await disconnect();
}

if (process.argv[1]?.includes("sportdepot-details.ts")) {
  scrapeSportDepotDetails().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export { scrapeSportDepotDetails };
