import { describe, it, expect } from "vitest";
import { filterLabels, filtersToParams, savedFilterKey, type DealFilters } from "./deal-filters";

const none: DealFilters = {
  search: "", stores: [], brands: [], genders: [], categories: [], categoryPaths: [], sizes: [],
  minDiscount: 50, minPrice: null, maxPrice: null,
};

describe("deal filters", () => {
  it("leaves defaults out of the URL", () => {
    expect(filtersToParams(none).toString()).toBe("");
  });
  it("treats the same filters picked in another order as one", () => {
    const a = savedFilterKey({ ...none, brands: ["NIKE", "ADIDAS"], sizes: ["45", "44"] });
    expect(a).toBe(savedFilterKey({ ...none, brands: ["ADIDAS", "NIKE"], sizes: ["44", "45"] }));
  });
  it("describes every filter", () => {
    const query = savedFilterKey({
      search: "air max", stores: ["buzz"], brands: ["NIKE"], genders: ["muski"], categories: [], categoryPaths: ["obuca/patike"],
      sizes: ["45"], minDiscount: 70, minPrice: 2000, maxPrice: 10000,
    });
    expect(filterLabels(query)).toEqual(["„air max“", "Muškarci", "Patike", "NIKE", "Vel. 45", "Buzz Sneakers", "70%+", "Od 2.000 RSD", "Do 10.000 RSD"]);
  });
});
