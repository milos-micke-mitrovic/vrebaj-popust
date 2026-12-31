import { createHash } from "crypto";
import { upsertDeal, logScrapeRun, disconnect, cleanupStaleProducts, Store, Gender } from "../db-writer";
import { extractBrandFromName } from "../../lib/brand-utils";
import { mapCategory } from "../../lib/category-mapper";
import { planetaPrices, type PlanetaPrices } from "./planeta-price";

/**
 * Planeta Sport via its hosted product search (Constructor.io), the same public API the
 * planetasport.rs storefront calls from the browser. planetasport.rs itself is behind a
 * Cloudflare challenge that blocks GitHub Actions (why planeta was dropped in Oct 2026),
 * but the search API isn't — and it returns name, prices and per-size stock, so no
 * browser and no separate details pass are needed.
 *
 * If this starts returning 401/empty, planeta rotated the key or zone: open
 * planetasport.rs in a browser and read `apiKey` / the *.cnstrc.com host from the page
 * source (or its network tab).
 */
const STORE: Store = "planeta";
const API_BASE = "https://wpkmgeuco-zone.cnstrc.com";
const API_KEY = "key_kDcWwmhIFSU2sSbD";
const ALL_PRODUCTS_GROUP = "2"; // "Svi proizvodi"
const PAGE_SIZE = 200;
const MAX_PAGES = 60;
const MIN_DISCOUNT = 50;

// The API has no discount sort, so walk the whole catalogue once per gender facet value.
const POL_TO_GENDER: Record<string, Gender> = {
  MUSKARCI: "muski",
  ZENE: "zenski",
  "ZENE-TRUDNICE": "zenski",
  "DEČACI": "deciji",
  "DEVOJČICE": "deciji",
  "PS/GS-U": "deciji",
  UNISEX: "unisex",
};

interface ApiVariation {
  data: { size?: string; deactivated?: boolean };
}
interface ApiResult {
  value: string;
  data: PlanetaPrices & {
    id: string;
    url: string;
    image_url?: string;
    deactivated?: boolean;
  };
  variations?: ApiVariation[];
}
interface ApiResponse {
  response: { total_num_results: number; results: ApiResult[] };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function generateId(url: string): string {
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

async function fetchPage(pol: string, page: number): Promise<ApiResponse> {
  const params = new URLSearchParams({
    key: API_KEY,
    c: "ciojs-client-2.0",
    i: "vrebajpopust",
    s: "1",
    num_results_per_page: String(PAGE_SIZE),
    page: String(page),
  });
  params.append("filters[pol]", pol);
  const url = `${API_BASE}/browse/group_id/${ALL_PRODUCTS_GROUP}?${params}`;

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as ApiResponse;
    } catch (err) {
      if (attempt >= 3) throw err;
      await sleep(2000 * attempt);
    }
  }
}

/** "RANG Patike xiti patike W - YWF25307-40#37" → "RANG Patike xiti patike W". */
function cleanName(value: string): string {
  return value.split("#")[0].replace(/\s+-\s+[A-Z0-9][A-Z0-9._\/-]*$/i, "").replace(/\s+/g, " ").trim();
}

async function scrapePlaneta(): Promise<void> {
  const errors: string[] = [];
  const seen = new Set<string>();
  let totalScraped = 0;
  let totalDeals = 0;
  const scrapeStartTime = new Date();

  console.log("Starting Planeta Sport scraper (Constructor search API)...");

  for (const [pol, gender] of Object.entries(POL_TO_GENDER)) {
    let polDeals = 0;
    for (let page = 1; page <= MAX_PAGES; page++) {
      let data: ApiResponse;
      try {
        data = await fetchPage(pol, page);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push(`${pol} page ${page}: ${message}`);
        console.error(`Error fetching ${pol} page ${page}:`, message);
        break;
      }

      const results = data.response.results || [];
      if (page === 1) console.log(`\n=== ${pol} (${gender}): ${data.response.total_num_results} products ===`);
      if (results.length === 0) break;

      for (const r of results) {
        const url = r.data.url?.split("?")[0];
        if (!url || seen.has(url)) continue;
        seen.add(url);
        totalScraped++;

        const { originalPrice, salePrice } = planetaPrices(r.data);
        if (salePrice <= 0 || salePrice >= originalPrice) continue;
        const discountPercent = Math.round(((originalPrice - salePrice) / originalPrice) * 100);
        if (discountPercent < MIN_DISCOUNT) continue;

        // In-stock sizes. Products with variations but none in stock are sold out.
        const variations = r.variations || [];
        const sizes = [
          ...new Set(
            variations
              .filter((v) => !v.data.deactivated && v.data.size)
              .map((v) => String(v.data.size).trim())
              .filter((s) => s && !/^(uni|univerzalna|one ?size)$/i.test(s))
          ),
        ];
        if (variations.length > 0 && variations.every((v) => v.data.deactivated)) continue;

        const name = cleanName(r.value);
        const cat = mapCategory(name + " " + url);
        // Like the other stores: shoes/clothes with no size in stock are effectively sold out.
        if (sizes.length === 0 && cat && (cat.startsWith("obuca/") || cat.startsWith("odeca/"))) continue;
        let imageUrl = r.data.image_url || "";
        if (imageUrl.startsWith("//")) imageUrl = "https:" + imageUrl;

        try {
          await upsertDeal({
            id: generateId(url),
            store: STORE,
            name,
            brand: extractBrandFromName(name),
            originalPrice,
            salePrice,
            discountPercent,
            url,
            imageUrl: imageUrl || null,
            sizes,
            categories: cat ? [cat] : [],
            gender,
            detailsComplete: true,
          });
          polDeals++;
          totalDeals++;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          errors.push(`upsert ${url}: ${message}`);
          console.error(`Upsert failed for ${url}:`, message);
        }
      }

      // Not "a short page is the last one": the API sometimes returns 199 of 200 in the middle.
      if (page * PAGE_SIZE >= data.response.total_num_results) break;
      await sleep(400 + Math.random() * 400);
    }
    console.log(`${pol}: ${polDeals} deals (running total ${totalDeals} of ${totalScraped} products)`);
  }

  await logScrapeRun(STORE, totalScraped, totalDeals, errors);
  await cleanupStaleProducts(STORE, scrapeStartTime, totalDeals, errors.length === 0 ? totalScraped : 0);

  console.log("\n=== Scraping Complete ===");
  console.log(`Total scraped: ${totalScraped}`);
  console.log(`Deals with ${MIN_DISCOUNT}%+ discount: ${totalDeals}`);
  if (errors.length > 0) console.log(`Errors: ${errors.length}`);

  await disconnect();
}

if (process.argv[1]?.includes("planeta.ts")) {
  scrapePlaneta().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

export { scrapePlaneta };
