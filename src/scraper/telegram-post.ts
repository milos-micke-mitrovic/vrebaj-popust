// Daily post for the Telegram channel, run in the nightly workflow after the details scrapers
// (sizes come from them): one picture with six deals on the day's theme, see src/lib/channel-post.ts.
// No-ops cleanly if the Telegram secrets aren't set.
//
// Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHANNEL_ID (@handle or -100… id), INGEST_URL, INGEST_SECRET.
// Preview without posting, from the local database (weekday 0 = Sunday, default today):
//   pnpm tsx src/scraper/telegram-post.ts --preview picture.png [weekday]
import "dotenv/config";
import puppeteer from "puppeteer";
import { readFileSync, writeFileSync } from "node:fs";
import {
  buildCaption, buildPictureHtml, CHANNEL_THEMES, pickChannelDeals, themeForDate, themeUrl,
  type ChannelDeal, type ChannelTheme,
} from "../lib/channel-post";

const { TELEGRAM_BOT_TOKEN: BOT, TELEGRAM_CHANNEL_ID: CHANNEL, INGEST_URL, INGEST_SECRET } = process.env;
const SITE = "https://www.vrebajpopust.rs";
const COUNT = 6;
const MIN_COUNT = 3; // fewer than this is not worth a post
const [previewFlag, previewFile, previewDay] = process.argv.slice(2);
const isPreview = previewFlag === "--preview" && !!previewFile;

// Transient network failures between the runner and the Worker / Telegram shouldn't cost the day's post.
async function fetchRetry(url: string, opts: RequestInit, tries = 3): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { ...opts, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      if (attempt === tries) throw e;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function loadDeals(theme: ChannelTheme): Promise<ChannelDeal[]> {
  const query = { categoryPaths: theme.categoryPaths, genders: theme.genders, maxPrice: theme.maxPrice };
  if (isPreview) return (await import("../lib/ingest-db")).getChannelDeals(query);
  const res = await fetchRetry(INGEST_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${INGEST_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "getChannelDeals", ...query }),
  });
  if (!res.ok) throw new Error(`getChannelDeals failed: HTTP ${res.status}`);
  return ((await res.json()) as { deals: ChannelDeal[] }).deals;
}

/** The photo as a data URL, or null when the store does not serve it. */
async function loadImage(deal: ChannelDeal): Promise<string | null> {
  for (const url of [deal.detailImageUrl, deal.imageUrl]) {
    if (!url) continue;
    try {
      const res = await fetchRetry(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" } }, 2);
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && type.startsWith("image/")) return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
      console.log(`  no photo (${res.status} ${type}) ${deal.store}: ${deal.name}`);
    } catch (e) {
      console.log(`  no photo (${e instanceof Error ? e.message : e}) ${deal.store}: ${deal.name}`);
    }
  }
  return null;
}

async function renderPicture(html: string): Promise<Uint8Array<ArrayBuffer>> {
  const browser = await puppeteer.launch({ headless: true, args: ["--no-sandbox"] }); // GitHub runners need no-sandbox
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(html, { waitUntil: "load" });
    return new Uint8Array(await page.screenshot({ type: "png", fullPage: true }));
  } finally {
    await browser.close();
  }
}

async function main(): Promise<void> {
  if (!isPreview && (!BOT || !CHANNEL || !INGEST_URL || !INGEST_SECRET)) {
    console.log("Telegram or ingest settings are missing — skipping the post.");
    return;
  }
  const theme = isPreview && previewDay ? CHANNEL_THEMES[Number(previewDay)] : themeForDate(new Date());

  // Some spares, in case a store does not serve a photo.
  const candidates = pickChannelDeals(await loadDeals(theme), COUNT + 4);
  const photos = await Promise.all(candidates.map(loadImage));
  const chosen = candidates.map((deal, i) => ({ deal, photo: photos[i] })).filter((c) => c.photo !== null).slice(0, COUNT);
  // Full rows of three only, so the picture has no holes.
  const items = chosen.slice(0, chosen.length - (chosen.length % 3));
  if (items.length < MIN_COUNT) {
    console.log(`Only ${chosen.length} suitable deals for "${theme.title}" — no post today.`);
    return;
  }

  const deals = items.map((i) => i.deal);
  const logo = `data:image/png;base64,${readFileSync("public/logos/vrebajpopust.png").toString("base64")}`;
  const picture = await renderPicture(buildPictureHtml(theme, deals, items.map((i) => i.photo!), logo));
  const caption = buildCaption(theme, deals, SITE);

  if (isPreview) {
    writeFileSync(previewFile, picture);
    console.log(caption);
    return;
  }

  const form = new FormData();
  form.set("chat_id", CHANNEL!);
  form.set("photo", new Blob([picture], { type: "image/png" }), "ponude.png");
  form.set("caption", caption);
  form.set("parse_mode", "HTML");
  form.set("reply_markup", JSON.stringify({ inline_keyboard: [[{ text: "Pogledaj sve ponude", url: themeUrl(theme, SITE) }]] }));
  // One try only: after a timeout the post may already be out, and a retry would publish it twice.
  const res = await fetchRetry(`https://api.telegram.org/bot${BOT}/sendPhoto`, { method: "POST", body: form }, 1);
  const result = (await res.json()) as { ok: boolean; description?: string };
  if (!result.ok) throw new Error(`Telegram refused the post: ${result.description}`);
  console.log(`Posted "${theme.title}" with ${deals.length} deals.`);
}

main().catch((e) => {
  // Never print the request itself: its address contains the bot token.
  console.error(e instanceof Error ? e.message : "Telegram post failed");
  process.exitCode = 1;
});
