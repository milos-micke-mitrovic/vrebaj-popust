import { describe, it, expect } from "vitest";
import { parseFilterSlug, generateSeoTitle, brandDisplay, buildFilterSlug, getRelatedFilters, SEO_FILTER_PAGES } from "./filter-parser";

describe("parseFilterSlug", () => {
  it("resolves single-word brand slugs", () => {
    const p = parseFilterSlug("joma");
    expect(p.isValid).toBe(true);
    expect(p.brand).toBe("JOMA");
  });

  it("resolves multi-word brand slugs (la-terra, sergio-tacchini)", () => {
    expect(parseFilterSlug("la-terra").brand).toBe("LA TERRA");
    expect(parseFilterSlug("sergio-tacchini").brand).toBe("SERGIO TACCHINI");
  });

  it("resolves brand + category combos", () => {
    const p = parseFilterSlug("la-terra-patike");
    expect(p.brand).toBe("LA TERRA");
    expect(p.category).toBe("patike");
  });

  it("resolves gender + category and store slugs", () => {
    const g = parseFilterSlug("muski-patike");
    expect(g.gender).toBe("muski");
    expect(g.category).toBe("patike");
    expect(parseFilterSlug("djak-sport").store).toBe("djaksport");
  });

  it("marks an empty/unknown slug invalid", () => {
    expect(parseFilterSlug("").isValid).toBe(false);
  });

  it("resolves every registry store slug, alone and with a brand", () => {
    expect(parseFilterSlug("buzz").store).toBe("buzz");
    expect(parseFilterSlug("intersport").store).toBe("intersport");
    expect(parseFilterSlug("tref-sport").store).toBe("trefsport");
    const p = parseFilterSlug("planeta-sport-nike");
    expect(p.store).toBe("planeta");
    expect(p.brand).toBe("NIKE");
    expect(buildFilterSlug(p)).toBe("planeta-sport-nike");
    expect(parseFilterSlug("extra-sports").store).toBe("extrasports");
    expect(parseFilterSlug("sport-depot").store).toBe("sportdepot");
    const e = parseFilterSlug("extra-sports-nike-patike");
    expect([e.store, e.brand, e.category]).toEqual(["extrasports", "NIKE", "patike"]);
  });

  it("lists every store page in the sitemap set", () => {
    for (const slug of ["djak-sport", "planeta-sport", "sport-vision", "n-sport", "buzz", "intersport", "extra-sports", "sport-depot", "tref-sport"]) {
      expect(SEO_FILTER_PAGES).toContain(slug);
    }
  });
});

describe("generateSeoTitle / brandDisplay", () => {
  it("title-cases brands so titles are not spammy ALL-CAPS", () => {
    expect(brandDisplay("LA TERRA")).toBe("La Terra");
    expect(brandDisplay("NIKE")).toBe("Nike");
  });
  it("builds a readable landing-page title", () => {
    expect(generateSeoTitle(parseFilterSlug("joma"))).toBe("Joma na popustu");
    expect(generateSeoTitle(parseFilterSlug("nike-patike"))).toBe("Nike patike na popustu");
  });
});

describe("landing-page wording", () => {
  const title = (slug: string) => generateSeoTitle(parseFilterSlug(slug));
  it("uses the gender adjective people search for, agreeing with the noun", () => {
    expect(title("patike-muski")).toBe("Muške patike na popustu");
    expect(title("kopacke-deciji")).toBe("Dečije kopačke na popustu");
    expect(title("duksevi-zenski")).toBe("Ženski duksevi na popustu");
    expect(title("nike-patike-deciji")).toBe("Dečije Nike patike na popustu");
    expect(title("nike-muski")).toBe("Nike za muškarce na popustu");
    expect(title("djak-sport-nike")).toMatch(/^Nike u .+ na popustu$/);
  });
  it("treats kopacke/papuce/sandale as categories, not brands", () => {
    const p = parseFilterSlug("sergio-tacchini-papuce");
    expect([p.brand, p.category]).toEqual(["SERGIO TACCHINI", "papuce"]);
    expect(parseFilterSlug("kopacke").brand).toBeNull();
  });
  it("words store-only and gender-only pages as full phrases", () => {
    expect(title("buzz")).toBe("Buzz popusti i akcije");
    expect(title("deciji")).toBe("Sportska oprema za decu na popustu");
  });
  it("spells brands Title Case gets wrong", () => {
    expect(title("cmp")).toBe("CMP na popustu");
    expect(title("mckinley")).toBe("McKinley na popustu");
    expect(title("ice-peak")).toBe("Icepeak na popustu");
  });
  it("has no duplicate sitemap pages", () => {
    expect(new Set(SEO_FILTER_PAGES).size).toBe(SEO_FILTER_PAGES.length);
  });
});

describe("buildFilterSlug", () => {
  it("orders parts store → brand → category → gender", () => {
    expect(buildFilterSlug(parseFilterSlug("muski-patike"))).toBe("patike-muski");
    expect(buildFilterSlug(parseFilterSlug("muski-nike"))).toBe("nike-muski");
    expect(buildFilterSlug(parseFilterSlug("nike-djak-sport"))).toBe("djak-sport-nike");
    expect(buildFilterSlug(parseFilterSlug("patike-the-north-face"))).toBe("the-north-face-patike");
  });

  it("keeps every sitemap slug canonical (no redirecting URLs in the sitemap)", () => {
    for (const slug of SEO_FILTER_PAGES) expect(buildFilterSlug(parseFilterSlug(slug))).toBe(slug);
  });
});

describe("getRelatedFilters", () => {
  it("links pages sharing a dimension, most overlap first, never itself", () => {
    const related = getRelatedFilters(parseFilterSlug("hoka-patike")).map((r) => r.slug);
    expect(related).not.toContain("hoka-patike");
    expect(related.slice(0, 2).sort()).toEqual(["hoka", "patike"]);
    expect(related).toContain("nike-patike");
  });
});
