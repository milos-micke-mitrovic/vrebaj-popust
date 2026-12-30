import { describe, expect, it } from "vitest";
import { buildCaption, channelDealName, CHANNEL_THEMES, pickChannelDeals, sizesLabel, themeForDate, themeUrl, type ChannelDeal } from "./channel-post";

const NOW = new Date("2026-12-30T10:00:00Z").getTime();
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
let next = 0;
const deal = (over: Partial<ChannelDeal> = {}): ChannelDeal => ({
  id: `d${next}`, store: "buzz", name: `Patike ${next++}`, brand: "NIKE", originalPrice: 10000, salePrice: 4000, discountPercent: 60,
  imageUrl: "https://x/y.jpg", detailImageUrl: null, sizes: '["42","43","44"]', createdAt: daysAgo(1), ...over,
});

describe("daily channel post", () => {
  it("follows the day of the week in Belgrade", () => {
    expect(themeForDate(new Date("2026-12-28T10:00:00Z")).title).toBe("Muške patike"); // Monday
    expect(themeForDate(new Date("2026-12-27T23:30:00Z")).title).toBe("Muške patike"); // already Monday there
    expect(themeForDate(new Date("2026-12-27T10:00:00Z")).title).toBe("Ženske trenerke i duksevi");
  });

  it("prefers deals that are new this week, then the higher discount", () => {
    const picked = pickChannelDeals(
      [deal({ id: "old", discountPercent: 90, createdAt: daysAgo(20), brand: "PUMA", store: "nsport" }), deal({ id: "a", discountPercent: 55 }), deal({ id: "b", discountPercent: 70 })],
      6, NOW,
    );
    expect(picked.map((d) => d.id)).toEqual(["b", "a", "old"]);
  });

  it("leaves out unknown brands, nearly sold out items and items without a photo", () => {
    expect(pickChannelDeals([deal({ brand: "XYZ" }), deal({ brand: null }), deal({ sizes: '["42"]' }), deal({ imageUrl: null })], 6, NOW)).toEqual([]);
  });

  it("allows two of a brand and three of a store", () => {
    expect(pickChannelDeals([deal(), deal(), deal()], 6, NOW)).toHaveLength(2);
    expect(pickChannelDeals(["NIKE", "PUMA", "ADIDAS", "ASICS"].map((brand) => deal({ brand })), 6, NOW)).toHaveLength(3);
  });

  it("shows the same product once", () => {
    expect(pickChannelDeals([deal({ name: "Kappa Maribel" }), deal({ name: "Kappa Maribel" })], 6, NOW)).toHaveLength(1);
    expect(pickChannelDeals([deal({ name: "Ellesse CUFFED" }), deal({ name: "ELLESSE Donji deo trenerke CUFFED", store: "nsport" })], 6, NOW)).toHaveLength(1);
  });

  it("writes readable names and sizes", () => {
    expect(channelDealName(deal({ name: "SERGIO TACCHINI Patike scone M" }))).toBe("Sergio Tacchini Patike scone");
    expect(channelDealName(deal({ name: "HUMMEL DUKS ZIP JACKET ZA ŽENE" }))).toBe("Hummel Duks ZIP Jacket za žene");
    expect(sizesLabel(deal({ sizes: '["44","42.5","41"]' }))).toBe("41, 42.5, 44");
    expect(sizesLabel(deal({ sizes: '["S","M","L"]' }))).toBe("S, M, L");
  });

  it("stays under Telegram's 1,024 visible characters and links every deal", () => {
    const deals = Array.from({ length: 6 }, () => deal({ name: "A & B ".repeat(20), sizes: '["36 2/3","37 1/3","38 2/3","39 1/3","40 2/3","41 1/3","42"]' }));
    const caption = buildCaption(CHANNEL_THEMES[0], deals, "https://s");
    expect(caption.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").length).toBeLessThan(1024);
    expect(caption.match(/https:\/\/s\/ponuda\//g)).toHaveLength(6);
    expect(themeUrl(CHANNEL_THEMES[0], "https://s")).toContain("genders=zenski");
  });
});
