import { describe, it, expect } from "vitest";
import { parsePushPrefs, dealMatches, prefsToUrl, buildNotification, prefLabels, type PushDeal, type PushPrefs } from "./push-match";

const prefs: PushPrefs = {
  gender: "muski",
  categories: ["obuca/patike", "odeca/jakne", "oprema/torbe"],
  sizes: { "obuca/patike": ["43"], "odeca/jakne": ["XXL"] },
  minDiscount: 50,
};
const deal = (over: Partial<PushDeal>): PushDeal => ({
  id: "d1", name: "Nike Air Max", brand: "NIKE", discountPercent: 60, salePrice: 8990,
  gender: "muski", categories: ["obuca/patike"], sizes: ["42", "43"], ...over,
});

describe("parsePushPrefs", () => {
  it("accepts valid prefs and drops unknown values", () => {
    const p = parsePushPrefs({ ...prefs, categories: [...prefs.categories, "evil"], sizes: { ...prefs.sizes, "obuca/patike": ["43", "99"] } });
    expect(p?.categories).toEqual(prefs.categories);
    expect(p?.sizes).toEqual(prefs.sizes);
  });
  it("rejects missing gender, no categories, or a sized category without a size", () => {
    expect(parsePushPrefs({ ...prefs, gender: "unisex" })).toBeNull();
    expect(parsePushPrefs({ ...prefs, categories: [] })).toBeNull();
    expect(parsePushPrefs({ ...prefs, sizes: { "obuca/patike": ["43"] } })).toBeNull();
    expect(parsePushPrefs({ ...prefs, categories: ["oprema/torbe"], sizes: {} })).not.toBeNull();
  });
  it("reads prefs saved with one size list for all categories", () => {
    const old = { gender: "muski", categories: ["obuca/patike", "odeca/majice", "odeca/trenerke"], shoeSizes: ["45"], clothingSizes: ["L"], minDiscount: 70 };
    expect(parsePushPrefs(old)?.sizes).toEqual({ "obuca/patike": ["45"], "odeca/majice": ["L"], "odeca/trenerke": ["L"] });
  });
});

describe("dealMatches", () => {
  it("matches gender + category + size", () => {
    expect(dealMatches(deal({}), prefs)).toBe(true);
  });
  it("rejects other gender, unisex, unwanted category, missing size, low discount", () => {
    expect(dealMatches(deal({ gender: "zenski" }), prefs)).toBe(false);
    expect(dealMatches(deal({ gender: "unisex" }), prefs)).toBe(false);
    expect(dealMatches(deal({ categories: ["oprema/carape"] }), prefs)).toBe(false);
    expect(dealMatches(deal({ sizes: ["40", "41"] }), prefs)).toBe(false);
    expect(dealMatches(deal({ sizes: [] }), prefs)).toBe(false);
    expect(dealMatches(deal({ discountPercent: 55 }), { ...prefs, minDiscount: 60 })).toBe(false);
  });
  it("treats XXL and 2XL as the same size, and needs no size for bags", () => {
    expect(dealMatches(deal({ categories: ["odeca/jakne"], sizes: ["2XL"] }), prefs)).toBe(true);
    expect(dealMatches(deal({ categories: ["oprema/torbe"], sizes: [] }), prefs)).toBe(true);
  });
});

describe("sizes per category", () => {
  const p: PushPrefs = { ...prefs, categories: ["odeca/majice", "odeca/trenerke"], sizes: { "odeca/majice": ["XL"], "odeca/trenerke": ["L"] } };
  it("follows XL shirts and L tracksuits without mixing them up", () => {
    expect(dealMatches(deal({ categories: ["odeca/majice"], sizes: ["XL"] }), p)).toBe(true);
    expect(dealMatches(deal({ categories: ["odeca/majice"], sizes: ["L"] }), p)).toBe(false);
    expect(dealMatches(deal({ categories: ["odeca/trenerke"], sizes: ["L"] }), p)).toBe(true);
    expect(dealMatches(deal({ categories: ["odeca/trenerke"], sizes: ["XL"] }), p)).toBe(false);
  });
});

describe("notification", () => {
  it("links a single match to the deal and many to the filtered grid", () => {
    expect(buildNotification([deal({})], prefs).url).toBe("/ponuda/d1");
    const n = buildNotification([deal({}), deal({ id: "d2", discountPercent: 75, name: "Puma X", brand: "PUMA" })], prefs);
    expect(n.title).toBe("2 nova popusta za tebe");
    expect(n.body).toContain("Puma X −75%");
    expect(n.url).toBe(prefsToUrl(prefs));
    expect(n.url).toContain("genders=muski&catPaths=obuca/patike,odeca/jakne,oprema/torbe&sizes=43,XXL");
  });
});

describe("prefLabels", () => {
  it("names every choice with its size, including the minimum discount", () => {
    expect(prefLabels({ ...prefs, minDiscount: 70 })).toEqual(["Muškarci", "Patike 43", "Jakne XXL", "Torbe", "Popust 70%+"]);
  });
});
