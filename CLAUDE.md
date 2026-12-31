# Project Rules for Claude

**VrebajPopust** (vrebajpopust.rs) is a Serbian sports-deals aggregator: nightly scrapers pull
products from 6 retailers, keep those discounted **50%+**, and serve them through a Next.js
storefront. Stack: **Next.js (App Router) + React + TypeScript + Tailwind**, **Prisma + SQLite
(Cloudflare D1)**, **Puppeteer** scrapers, hosted on **Cloudflare Workers** via `@opennextjs/cloudflare`.

> The maintainer prefers to review outcomes over reading code and defers engineering judgment to
> Claude. Make safe, well-reasoned decisions, keep the codebase lean, flag anything risky, and
> honestly say when something is *not* worth doing rather than manufacturing work.

## Git Commits
- Single-sentence commit messages. No co-author attribution. Only commit when work is complete.
- Always build before committing (catches TypeScript/build errors), the same way CI does — a plain
  `pnpm build` fails on `/admin` prerender because the build needs a SQLite `DATABASE_URL`:
  `DATABASE_URL="file:./local.db" pnpm prisma db push --skip-generate && DATABASE_URL="file:./local.db" pnpm build`
  (`local.db` is gitignored). Chain the commit with `&&` so it never runs after a failed build.
- Run `pnpm test` before committing changes to logic in `src/lib/` (deploys are gated on tests).

## Deployment (IMPORTANT)
- **Cloudflare Workers + D1** (the old DigitalOcean VPS, pm2, nginx and Postgres are gone). Worker
  `vrebaj-popust`, D1 database `vrebaj-popust-db` (binding `DB`), config in `wrangler.jsonc`.
- **Pushing to `main` auto-deploys** via `.github/workflows/deploy-cloudflare.yml` (a `test` job runs
  first, then `pnpm cf:build` + upload). Changes only under `scripts/**` (ops tooling) don't deploy.
- **Preview:** push a `preview/**` branch → the same workflow uploads a Worker version and logs a
  `*.workers.dev` preview URL without touching the live site.
- Worker secrets (`INGEST_SECRET`, `ADMIN_SECRET`, `VAPID_PRIVATE_KEY`) are set with `wrangler secret put`.
  `NEXT_PUBLIC_*` vars are **build-time** — they must be in the deploy workflow's build env, not Worker vars.
- Pushing `main` deploys the live site, so don't push half-done work or trigger pointless deploys.
- Scraper code goes live on the next scheduled GitHub Actions run (GHA checks out latest `main`);
  only web-app changes need a deploy.

## Scrapers — the main source of breakage
- 9 stores. **`src/lib/stores.ts` is the single store registry**: UI, filters, sitemap, health check,
  Telegram and site copy ("Pratimo N prodavnica") all derive from it. Adding a store = registry entry +
  `public/logos/` + `src/scraper/stores/<store>.ts` (+ `-details.ts`) + jobs in `nightly-scrape.yml` and a
  `scrape-<store>.yml`. Office Shoes stays dropped (Cloudflare blocks GHA; reviving needs a non-GHA IP).
  Scrapers break when a retailer changes markup or **rotates their sale-listing URL** (djaksport did this repeatedly).
- Prefer crawling a store's **whole catalogue sorted by discount and stopping below 50%** over sale/campaign
  pages, which rotate and miss items: buzz and extrasports (`sort=justDiscountByPriceDesc&limit=100`), sportdepot (outlet is discount-sorted).
- Store specifics: **planeta** reads its Constructor.io search API (planetasport.rs itself is Cloudflare-blocked
  from GHA; if it returns 0, the public key/zone in the page source rotated; it moves the sale price
  between `price` and `special_price_extra`, see `planeta-price.ts`). **sportdepot** must space requests
  6 s apart (it returns 429 faster). **sportvision** reads the shown final price (outlet items stack "+10%").
- Details scrapers delete footwear/clothing with no in-stock sizes, but must **skip, not delete, when no size
  picker can be read** (markup changed) — a redesign once wiped deals this way.
- `Deal.stockLeft` (pieces left across all sizes, null = unknown) drives the "Poslednji komadi" badge. Only nsport,
  intersport and sportvision report stock, so their details scrapers re-read every deal nightly (`REFRESH_NIGHTLY`).
  nsport/intersport share `cart-sizes.ts`; a disabled buy button is what marks a product as really sold out there.
- **Telegram channel:** `src/scraper/telegram-post.ts` posts one picture with 6 deals after the nightly details scrapers; the theme follows
  the weekday (`src/lib/channel-post.ts`). Preview all of it locally without posting: `pnpm tsx src/scraper/telegram-post.ts --preview out.png [weekday]`.
  The `telegram-test.yml` workflow really posts to the channel.
- `src/scraper/health-check.ts` runs nightly and fails the job (GitHub emails) when a store drops below threshold or loses
  over half of the previous run's deals.
- **When a store scrapes ~0 deals:** the sale URL almost certainly rotated. Find the current
  discount listing on the live site (puppeteer-stealth gets past Cloudflare) and update that
  store's `SALE_URL` / sale param. djaksport no longer uses campaign slugs — it crawls
  `/all-products?product_list_order=saving` (discounted items first), so it's immune to campaign
  rotations and category renames (falls back to muskarci/zene/deca if that listing is empty). Its `?am_on_sale=1` filter is Cloudflare-blocked from GHA — don't use it.
  Don't use its discount sort (`promotion_calculated_discount_percent`) either: it leaves out items, and stopping
  below 50% there lost ~340 of ~1,500 valid deals (Dec 2026).
- Scrapers never touch the DB directly: they write through the authed `POST /api/ingest` endpoint
  (`INGEST_URL` / `INGEST_SECRET` GitHub secrets), so they need the live Worker to run.
- `mapCategory` lets the shop's Serbian product word decide (the first one in the name), before English words in model names;
  `normalizeSizes` cleans sizes on write. After changing either, compare old and new results over the whole catalogue before pushing.
- Every scraper: appends an md5 URL-hash suffix to the deal `id` (prevents unique-constraint
  collisions), and wraps each `upsertDeal` in try/catch (one bad product can't abort a run).

## Rendering — rules that were broken once
- **Never load the whole catalogue in a page or layout** (Worker isolates have 128 MB; ~8,000 rows per render caused
  `exceededMemory` errors in Dec 2026). Use the targeted queries in `src/lib/deals.ts`, and keep deal lists out of the root layout.
- **Repeated deal queries go through `cachedQuery`** (`src/lib/query-cache.ts`, ~5–10 min old at most), and links to deals and listings
  use `prefetch={false}`. Without both, seven parallel browsers made D1 answer "DB is overloaded" and visitors saw error pages
  (Dec 2026). These are HTTP 500s, not Worker crashes, so Cloudflare's error count and `ops-check` do not show them.
- **Providers must always render `children`** — a `return null` until mounted shipped every page with an empty `<body>`
  to Google. Check with `curl -s <url> | grep -c "<h1"`. Components whose first render reads localStorage must be
  browser-only (see `DealsGrid`), or they cause hydration mismatches.

## Design
- Calm, neutral look: black/white/gray with red (`red-600`, softened in `globals.css`) only for accents. The maintainer
  rejected a full red hero ("hurts my eyes") and asked for strong contrast of grays in the light theme.
- Logo = gray mascot peeking behind a red %. `public/logos/vrebajpopust.svg` is the source; a logo change also means
  `vrebajpopust.png`, `src/app/{favicon.ico,icon.png,apple-icon.png,opengraph-image.jpeg}`, `public/apple-touch-icon.png`, `public/icons/*`.
- A page that sets its own `openGraph` must include `images: OG_IMAGES` (`src/lib/og.ts`), or it is shared without a picture.
- New Year decorations (`src/components/holiday.tsx`) show 15 Dec – 14 Jan by date (`src/lib/holiday.ts`); nothing to remove by hand.
- The header hides on scroll down; sticky elements below it must use `top-(--header-h)`.

## Database
- Prisma (`provider = "sqlite"`) on **Cloudflare D1**. Array fields (`sizes`, `categories`, `errors`)
  are JSON-encoded TEXT — use the helpers in `src/lib/json-array.ts`. `src/lib/db.ts` gives a
  per-request D1 client on Workers (with retries on transient D1 read errors).
- No migrations: schema changes go into `prisma/schema.prisma` **and** must be applied to remote D1
  by hand (`wrangler d1 execute vrebaj-popust-db --remote --command "ALTER TABLE …"`); the deploy
  does not do it. Query prod with `wrangler d1 execute vrebaj-popust-db --remote --command "…"`.
- **No backups needed:** all deals are re-scrapable nightly and contact messages don't matter —
  the user deliberately decided this. **Do not nag about backups.**

## Monitoring
- `node scripts/ops-check.mjs` — one-command sweep: site status, Worker requests/errors, real
  visitors (Cloudflare Web Analytics), per-store scraper runs, and Google Search Console clicks.
- Runtime errors: Cloudflare Workers Observability (dashboard → Compute → Observability). No Sentry.

## Testing
- Vitest unit tests live next to the code as `src/**/*.test.ts` — they cover the pure business
  logic in `src/lib/` (brand extraction, filter/slug parsing, category & gender mapping,
  price/size/name normalization). Run with `pnpm test`. Update/extend them when changing that logic.

## Language & Code Style
- User-facing text is **Serbian**. Use "Najveći popusti" (not "Najbolji popusti").
  Avoid technical terms like "agregator" — use user-friendly wording.
- Follow existing patterns in the codebase.

## Development
- **Never start the dev server** — the user runs it themselves.
- Use **pnpm** (not npm).
