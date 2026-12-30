import { filtersToParams } from "./deal-filters";
import { parseStringArray } from "./json-array";
import { STORES } from "./stores";
import { cleanProductName } from "./utils";
import type { CategoryPath, Gender, Store } from "@/types/deal";

// The daily Telegram channel post: one themed picture with six deals and a
// caption that links to each. The theme follows the day of the week, so people know what to expect.

export interface ChannelDeal {
  id: string;
  store: string;
  name: string;
  brand: string | null;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  imageUrl: string | null;
  detailImageUrl: string | null;
  sizes: string; // JSON array, as stored
  createdAt: string | Date;
}

export interface ChannelTheme {
  title: string;
  categoryPaths: CategoryPath[];
  gender: Gender;
}

/**
 * Index = day of the week, Sunday first (Date#getDay). Every theme is for one audience only: mixed posts
 * sent people to products for the other gender. Themes do not overlap, so a deal is not repeated during the week.
 */
export const CHANNEL_THEMES: ChannelTheme[] = [
  { title: "Ženske trenerke i duksevi", categoryPaths: ["odeca/trenerke", "odeca/duksevi"], gender: "zenski" },
  { title: "Muške patike", categoryPaths: ["obuca/patike"], gender: "muski" },
  { title: "Ženske patike", categoryPaths: ["obuca/patike"], gender: "zenski" },
  { title: "Muške jakne", categoryPaths: ["odeca/jakne"], gender: "muski" },
  { title: "Za decu", categoryPaths: ["obuca/patike", "obuca/cizme", "odeca/jakne", "odeca/trenerke"], gender: "deciji" },
  { title: "Ženske jakne", categoryPaths: ["odeca/jakne"], gender: "zenski" },
  { title: "Muške trenerke i duksevi", categoryPaths: ["odeca/trenerke", "odeca/duksevi"], gender: "muski" },
];

export const themeForDate = (date: Date) => {
  const day = date.toLocaleDateString("en-US", { timeZone: "Europe/Belgrade", weekday: "short" });
  return CHANNEL_THEMES[["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(day)];
};

const WELL_KNOWN = new Set([
  "NIKE", "ADIDAS", "PUMA", "NEW BALANCE", "ASICS", "REEBOK", "CONVERSE", "VANS", "UNDER ARMOUR", "JORDAN",
  "SKECHERS", "CHAMPION", "KAPPA", "ELLESSE", "SERGIO TACCHINI", "HUMMEL", "FILA", "THE NORTH FACE", "COLUMBIA",
  "TIMBERLAND", "SALOMON", "UMBRO", "LACOSTE", "TOMMY HILFIGER", "CALVIN KLEIN", "HELLY HANSEN", "NAUTICA", "CMP", "4F",
]);
// Two stores can sell the same product as "Ellesse CUFFED" and "ELLESSE Donji deo trenerke CUFFED".
const productKey = (d: ChannelDeal) =>
  channelDealName(d).toLowerCase().replace(/\b(donji deo trenerke|trenerka|patike|jakna|duks)\b/g, "").replace(/\s+/g, " ").trim();
const FRESH_MS = 7 * 24 * 60 * 60 * 1000; // a theme returns weekly, so "new this week" also means "not posted before"
const MIN_SIZES = 3;

/**
 * Best deals first: well-known brands with enough sizes left, new this week before older ones,
 * no product twice, at most two of a brand and three of a store so the picture is varied.
 */
export function pickChannelDeals(deals: ChannelDeal[], limit: number, now = Date.now()): ChannelDeal[] {
  const isFresh = (d: ChannelDeal) => now - new Date(d.createdAt).getTime() < FRESH_MS;
  const ranked = deals
    .filter((d) => (d.detailImageUrl || d.imageUrl) && WELL_KNOWN.has((d.brand ?? "").toUpperCase()))
    .filter((d) => parseStringArray(d.sizes).length >= MIN_SIZES)
    .sort((a, b) => Number(isFresh(b)) - Number(isFresh(a)) || b.discountPercent - a.discountPercent);

  const picked: ChannelDeal[] = [];
  const count = (key: "brand" | "store", value: string | null) => picked.filter((p) => p[key] === value).length;
  for (const d of ranked) {
    if (picked.length === limit) break;
    if (picked.some((p) => productKey(p) === productKey(d))) continue;
    if (count("brand", d.brand) < 2 && count("store", d.store) < 3) picked.push(d);
  }
  return picked;
}

const price = (n: number) => `${Math.round(n).toLocaleString("de-DE")} RSD`;
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const storeName = (id: string) => STORES[id as Store]?.cardName ?? id;

/** "SERGIO TACCHINI Patike scone M" → "Sergio Tacchini Patike scone": no shouting, no trailing gender code. */
export function channelDealName(d: ChannelDeal): string {
  const name = cleanProductName(d.name)
    .replace(/\s+(M|W|BG|BP|BPG|GP|GS|PS|TD|K|J)$/, "")
    .replace(/\p{Lu}{4,}/gu, (w) => w[0] + w.slice(1).toLowerCase())
    .replace(/ (ZA|U|I|OD|SA) (?=\p{L})/giu, (w) => w.toLowerCase())
    .replace(/ (Muškarce|Žene|Decu|Dečake|Devojčice)\b/g, (w) => w.toLowerCase());
  return name.length > 48 ? `${name.slice(0, 47).trimEnd()}…` : name;
}

export function sizesLabel(d: ChannelDeal, max = 6): string {
  const sizes = parseStringArray(d.sizes);
  const sorted = sizes.every((s) => !isNaN(parseFloat(s))) ? [...sizes].sort((a, b) => parseFloat(a) - parseFloat(b)) : sizes;
  return sorted.length > max ? `${sorted.slice(0, max).join(", ")}…` : sorted.join(", ");
}

const TRACKING = "utm_source=telegram"; // shows up as a source in Google Analytics

export function themeUrl(theme: ChannelTheme, site: string): string {
  const params = filtersToParams({
    search: "", stores: [], brands: [], categories: [], sizes: [],
    genders: [theme.gender], categoryPaths: theme.categoryPaths,
    minDiscount: 50, minPrice: null, maxPrice: null,
  });
  return `${site}/ponude?${params.size ? `${params}&` : ""}${TRACKING}`;
}

/** HTML caption; numbers match the picture. Telegram allows 1,024 visible characters. */
export function buildCaption(theme: ChannelTheme, deals: ChannelDeal[], site: string): string {
  const lines = deals.map(
    (d, i) =>
      `${i + 1}. <a href="${site}/ponuda/${d.id}?${TRACKING}">${escapeHtml(channelDealName(d))}</a>\n` +
      `<b>${price(d.salePrice)}</b> (-${d.discountPercent}%) · vel. ${escapeHtml(sizesLabel(d))}`,
  );
  return `<b>${theme.title}: izbor dana</b>\n\n${lines.join("\n\n")}`;
}

/** The picture: a numbered grid of the deals, rendered to PNG by the scraper's browser. `images` are data URLs. */
export function buildPictureHtml(theme: ChannelTheme, deals: ChannelDeal[], images: string[], logo: string): string {
  const tiles = deals
    .map(
      (d, i) => `<div class="tile"><div class="photo"><img src="${images[i]}"><b class="nr">${i + 1}</b><b class="off">-${d.discountPercent}%</b></div>
<div class="info"><div class="name">${escapeHtml(channelDealName(d))}</div><div class="prices"><b>${price(d.salePrice)}</b><s>${price(d.originalPrice)}</s></div><div class="store">${escapeHtml(storeName(d.store))}</div></div></div>`,
    )
    .join("");
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1200px;padding:48px;background:#0a0a0b;color:#fff;font-family:Outfit,"Helvetica Neue",Arial,sans-serif}
header{display:flex;align-items:center;justify-content:space-between;margin-bottom:36px}h1{font-size:72px;line-height:1.05;font-weight:900;letter-spacing:-.03em;text-transform:uppercase}
header img{height:104px;margin-left:32px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.tile{background:#18181b;border-radius:28px;overflow:hidden}.photo{position:relative;height:340px;background:#fff}.photo img{width:100%;height:100%;object-fit:contain;padding:16px}
.nr,.off{position:absolute;top:16px;border-radius:99px;font-size:28px;line-height:48px}.nr{left:16px;width:48px;text-align:center;background:#0a0a0b}.off{right:16px;padding:0 18px;background:#c83232}
.info{padding:22px}.name{font-size:26px;line-height:1.25;height:65px;overflow:hidden}.prices{margin-top:14px;display:flex;align-items:baseline;gap:12px;white-space:nowrap}.prices b{font-size:36px;color:#f05252}.prices s,.store{font-size:22px;color:#a1a1aa}.store{margin-top:6px}
footer{margin-top:32px;font-size:28px;color:#d4d4d8;text-align:center}</style>
<header><h1>${escapeHtml(theme.title)}</h1><img src="${logo}"></header><div class="grid">${tiles}</div><footer>vrebajpopust.rs</footer>`;
}
