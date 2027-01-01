import "dotenv/config";
import type { Store } from "../types/deal";
import type { ScrapeRunSummary } from "../lib/ingest-types";
import { parseStringArray } from "../lib/json-array";
import { STORE_IDS } from "../lib/stores";

const INGEST_URL = process.env.INGEST_URL;
const INGEST_SECRET = process.env.INGEST_SECRET;

// Reads recent scrape runs via the same authenticated /api/ingest endpoint the
// scrapers write through (D1 isn't reachable directly from GitHub Actions).
async function fetchRecentRuns(sinceHours: number): Promise<ScrapeRunSummary[]> {
  if (!INGEST_URL || !INGEST_SECRET) {
    throw new Error("INGEST_URL / INGEST_SECRET are not set — health-check reads via /api/ingest.");
  }
  const res = await fetch(INGEST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${INGEST_SECRET}` },
    body: JSON.stringify({ action: "getRecentScrapeRuns", sinceHours }),
  });
  if (!res.ok) throw new Error(`health-check fetch failed: HTTP ${res.status}`);
  const { runs } = (await res.json()) as { runs: ScrapeRunSummary[] };
  return runs;
}

const ALL_STORES: Store[] = STORE_IDS;

// `--only <store>` checks a single store (used by a store's own retry workflow).
const onlyIdx = process.argv.indexOf("--only");
const ONLY = onlyIdx > -1 ? (process.argv[onlyIdx + 1] as Store) : null;
const STORES: Store[] = ONLY ? [ONLY] : ALL_STORES;

// Stores with their own scheduled retry workflow that runs `health-check --only <store>`
// afterwards. Their nightly failures don't fail the nightly job (the retry's own check
// alerts if it fails too). (none currently — officeshoes used this before being dropped.)
const RETRIED_LATER: Partial<Record<Store, string>> = {};
const isDeferred = (store: Store): boolean => !ONLY && !!RETRIED_LATER[store];

// Any scraper producing fewer than this is considered broken.
// Set per-store overrides here if a store has a legitimately small catalog.
const MIN_HEALTHY_DEALS = 5;
// A run that read at least this many products is a working scraper even if few qualify.
const MIN_SCRAPED_FOR_QUIET = 50;
// Losing over half of the previous run's deals usually means the store changed how it reports
// prices (planeta, Dec 2026: 2,800 → 872). Alerts once, since the next run compares with this one.
const MIN_DEALS_FOR_DROP_CHECK = 100;
// A store that reads 0 products (IP block) only fails once it has had no full read for this long.
const BLOCK_GRACE_HOURS = 72;

// Self-expiring alert snooze for a KNOWN, acknowledged issue we're deliberately waiting
// out — stops the nightly failure email from repeating while we watch, without going
// blind. The store still appears in the report (marked SNOOZED); it just doesn't fail the
// job. The mute AUTO-LIFTS after `until`, so a forgotten snooze can't hide a real outage.
// (none currently) — e.g. planeta (Sept 2026) and officeshoes (Oct–Nov 2026) were snoozed
// here during persistent Cloudflare blocks before being dropped entirely.
const SNOOZED: Partial<Record<Store, { until: string; reason: string }>> = {};
const isSnoozed = (store: Store): boolean => {
  const s = SNOOZED[store];
  return !!s && new Date() < new Date(s.until);
};

interface Issue {
  store: Store;
  severity: "critical" | "warning";
  message: string;
}

async function main(): Promise<void> {
  const runs = await fetchRecentRuns(BLOCK_GRACE_HOURS);
  const latestCutoff = Date.now() - 6 * 60 * 60 * 1000;

  const latestByStore = new Map<Store, ScrapeRunSummary>();
  const lastFullReadByStore = new Map<Store, ScrapeRunSummary>();
  for (const run of runs) {
    const store = run.store as Store;
    if (!latestByStore.has(store) && new Date(run.startedAt).getTime() >= latestCutoff) {
      latestByStore.set(store, run);
    }
    if (!lastFullReadByStore.has(store) && (run.totalScraped ?? 0) >= MIN_SCRAPED_FOR_QUIET) {
      lastFullReadByStore.set(store, run);
    }
  }

  const issues: Issue[] = [];

  for (const store of STORES) {
    const latest = latestByStore.get(store);
    if (!latest) {
      issues.push({
        store,
        severity: "critical",
        message: "No scrape run in last 6 hours",
      });
      continue;
    }
    const latestErrors = parseStringArray(latest.errors);
    const previous = runs.find((r) => r.store === store && r.startedAt < latest.startedAt && r.filteredCount > 0);
    // Checked before the "quiet store" case, which would otherwise pass a fall from 199 to 2 (sportdepot, Jan 2027).
    const dropped =
      (latest.totalScraped ?? 0) > 0 &&
      !!previous &&
      previous.filteredCount >= MIN_DEALS_FOR_DROP_CHECK &&
      latest.filteredCount < previous.filteredCount / 2;
    if (dropped) {
      issues.push({
        store,
        severity: "critical",
        message: `Deals fell from ${previous!.filteredCount} to ${latest.filteredCount} — compare a few prices with the store's site (a sale may have ended)`,
      });
    } else if (latest.filteredCount < MIN_HEALTHY_DEALS) {
      // Scraped a healthy listing without errors but few qualify → the store simply has
      // no 50%+ discounts right now (e.g. officeshoes repricing its sale to -20%). The
      // scraper works, so warn instead of failing; nothing to fix on our side.
      const storeQuiet = (latest.totalScraped ?? 0) >= MIN_SCRAPED_FOR_QUIET && latestErrors.length === 0;
      // Read nothing (site blocked our IP) but a full read succeeded within the grace
      // window → a passing block; cleanup was skipped so existing deals stay up. Only
      // fail once the store has been unreadable for the whole window.
      const lastFull = lastFullReadByStore.get(store);
      const blockedBriefly = (latest.totalScraped ?? 0) === 0 && !!lastFull;
      issues.push({
        store,
        severity: storeQuiet || blockedBriefly ? "warning" : "critical",
        message: storeQuiet
          ? `Only ${latest.filteredCount} deals of ${latest.totalScraped} products scraped — store has few 50%+ discounts right now (scraper OK)`
          : blockedBriefly
            ? `Read 0 products (likely blocked); last full read ${lastFull!.startedAt} — deals kept, fails if unreadable for ${BLOCK_GRACE_HOURS}h`
            : `Only ${latest.filteredCount} deals (expected >= ${MIN_HEALTHY_DEALS})`,
      });
    }
    if (latestErrors.length > 0) {
      const preview = latestErrors.slice(0, 3).join("; ").slice(0, 300);
      issues.push({
        store,
        severity: "warning",
        message: `Errors: ${preview}`,
      });
    }
  }

  console.log("\n=== Scraper Health Report ===\n");
  for (const store of STORES) {
    const latest = latestByStore.get(store);
    const errCount = latest ? parseStringArray(latest.errors).length : 0;
    const status = latest
      ? `${latest.filteredCount} deals` +
        (errCount > 0 ? ` + ${errCount} errors` : "")
      : "NO RUN";
    const snooze = isSnoozed(store) ? `  (SNOOZED until ${SNOOZED[store]!.until})` : "";
    console.log(`  ${store.padEnd(14)} ${status}${snooze}`);
  }
  console.log();

  if (issues.length === 0) {
    console.log("All scrapers healthy.\n");
    process.exit(0);
  }

  console.log("=== Issues ===\n");
  let critical = 0;
  for (const issue of issues) {
    const snoozed = isSnoozed(issue.store);
    const deferred = isDeferred(issue.store);
    const tag = snoozed
      ? " (SNOOZED — not failing)"
      : deferred
        ? ` (not failing — ${RETRIED_LATER[issue.store]} retries later and alerts if still broken)`
        : "";
    console.log(`  [${issue.severity.toUpperCase()}] ${issue.store}: ${issue.message}${tag}`);
    if (issue.severity === "critical" && !snoozed && !deferred) critical++;
  }
  console.log();

  process.exit(critical > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
