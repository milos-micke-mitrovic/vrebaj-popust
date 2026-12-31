import { describe, expect, it } from "vitest";
import { planetaPrices } from "./planeta-price";

describe("planetaPrices", () => {
  it("reads a sale given as price and old price", () => {
    expect(planetaPrices({ price: 3999.99, price_old: 7999.99 })).toEqual({ originalPrice: 8000, salePrice: 4000 });
  });

  it("reads a sale given only as a special price", () => {
    expect(planetaPrices({ price: 11999.99, price_old: "", special_price_extra: 4499.99 })).toEqual({
      originalPrice: 12000,
      salePrice: 4500,
    });
  });

  it("uses the extra discount on top of a sale", () => {
    expect(planetaPrices({ price: 3999.99, price_old: 7999.99, special_price_extra: 3599.99 })).toEqual({
      originalPrice: 8000,
      salePrice: 3600,
    });
  });

  it("shows no discount for a full-price product", () => {
    expect(planetaPrices({ price: 5000, price_old: "", special_price_extra: "" })).toEqual({
      originalPrice: 5000,
      salePrice: 5000,
    });
  });
});
