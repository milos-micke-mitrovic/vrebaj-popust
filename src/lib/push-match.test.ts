import { describe, it, expect } from "vitest";
import { parsePushPrefs, dealMatches, itemsToUrl, buildNotification, type PushDeal, type PushItem } from "./push-match";

const sneakers: PushItem = { gender: "muski", category: "obuca/patike", brands: [], sizes: ["43"], minDiscount: 50 };
const jackets: PushItem = { gender: "muski", category: "odeca/jakne", brands: [], sizes: ["XXL"], minDiscount: 50 };
const bags: PushItem = { gender: "muski", category: "oprema/torbe", brands: [], sizes: [], minDiscount: 50 };
const prefs = { items: [sneakers, jackets, bags] };
const deal = (over: Partial<PushDeal>): PushDeal => ({
  id: "d1", name: "Nike Air Max", brand: "NIKE", discountPercent: 60, salePrice: 8990,
  gender: "muski", categories: ["obuca/patike"], sizes: ["42", "43"], ...over,
});

describe("parsePushPrefs", () => {
  it("keeps valid items and drops unknown sizes", () => {
    expect(parsePushPrefs({ items: [{ ...sneakers, sizes: ["43", "99"] }, jackets, bags] })).toEqual(prefs);
  });
  it("drops items with a bad gender, unknown category or no size", () => {
    expect(parsePushPrefs({ items: [{ ...sneakers, gender: "unisex" }] })).toBeNull();
    expect(parsePushPrefs({ items: [{ ...sneakers, category: "evil" }] })).toBeNull();
    expect(parsePushPrefs({ items: [{ ...sneakers, sizes: [] }, bags] })).toEqual({ items: [bags] });
    expect(parsePushPrefs({ items: [] })).toBeNull();
    expect(parsePushPrefs(null)).toBeNull();
  });
  it("reads prefs saved before the list existed", () => {
    const old = { gender: "muski", categories: ["obuca/patike", "odeca/majice"], shoeSizes: ["45"], clothingSizes: ["L"], minDiscount: 70 };
    expect(parsePushPrefs(old)).toEqual({
      items: [
        { gender: "muski", category: "obuca/patike", brands: [], sizes: ["45"], minDiscount: 70 },
        { gender: "muski", category: "odeca/majice", brands: [], sizes: ["L"], minDiscount: 70 },
      ],
    });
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
    expect(dealMatches(deal({ discountPercent: 55 }), { items: [{ ...sneakers, minDiscount: 60 }] })).toBe(false);
  });
  it("treats XXL and 2XL as the same size, and needs no size for bags", () => {
    expect(dealMatches(deal({ categories: ["odeca/jakne"], sizes: ["2XL"] }), prefs)).toBe(true);
    expect(dealMatches(deal({ categories: ["oprema/torbe"], sizes: [] }), prefs)).toBe(true);
  });
  it("keeps person, size and discount of each list item separate", () => {
    const family = { items: [sneakers, { gender: "zenski", category: "obuca/cizme", brands: [], sizes: ["38"], minDiscount: 60 } as PushItem] };
    const boots = { gender: "zenski", categories: ["obuca/cizme"], sizes: ["38"] };
    expect(dealMatches(deal(boots), family)).toBe(true);
    expect(dealMatches(deal({ ...boots, discountPercent: 55 }), family)).toBe(false);
    expect(dealMatches(deal({ ...boots, sizes: ["43"] }), family)).toBe(false);
    expect(dealMatches(deal({ ...boots, gender: "muski" }), family)).toBe(false);
    expect(dealMatches(deal({ discountPercent: 55 }), family)).toBe(true);
  });
});

describe("brands per item", () => {
  const shirts: PushItem = { gender: "muski", category: "odeca/majice", brands: ["NIKE"], sizes: ["XL"], minDiscount: 50 };
  const wanted = { items: [{ ...sneakers, brands: ["ADIDAS"] }, shirts] };
  it("follows Adidas sneakers and Nike shirts, however the store spells them", () => {
    expect(dealMatches(deal({ brand: "Adidas" }), wanted)).toBe(true);
    expect(dealMatches(deal({ brand: "Nike" }), wanted)).toBe(false);
    expect(dealMatches(deal({ brand: null }), wanted)).toBe(false);
    const shirt = { categories: ["odeca/majice"], sizes: ["XL"] };
    expect(dealMatches(deal({ ...shirt, brand: "Nike" }), wanted)).toBe(true);
    expect(dealMatches(deal({ ...shirt, brand: "ADIDAS" }), wanted)).toBe(false);
  });
  it("unifies saved brand names and puts them in the link", () => {
    expect(parsePushPrefs({ items: [{ ...shirts, brands: ["Nike", "NIKE", 5] }] })).toEqual({ items: [shirts] });
    expect(itemsToUrl([shirts])).toContain("brands=NIKE");
    expect(itemsToUrl([shirts, sneakers])).not.toContain("brands=");
  });
});

describe("itemsToUrl", () => {
  it("filters exactly for one item and combines several", () => {
    expect(itemsToUrl([{ ...jackets, minDiscount: 70 }])).toBe(
      "/ponude?genders=muski&catPaths=odeca/jakne&sizes=XXL&minDiscount=70&sort=newest",
    );
    expect(itemsToUrl([sneakers, jackets])).toBe("/ponude?genders=muski&catPaths=obuca/patike,odeca/jakne&sizes=43,XXL&sort=newest");
    expect(itemsToUrl([sneakers, bags])).not.toContain("sizes=");
  });
});

describe("notification", () => {
  it("links a single match to the deal and many to the list items they matched", () => {
    expect(buildNotification([deal({})], prefs).url).toBe("/ponuda/d1");
    const n = buildNotification([deal({}), deal({ id: "d2", discountPercent: 75, name: "Puma X", brand: "PUMA" })], prefs);
    expect(n.title).toBe("2 nova popusta za tebe");
    expect(n.body).toContain("Puma X −75%");
    expect(n.url).toBe(itemsToUrl([sneakers]));
  });
});
