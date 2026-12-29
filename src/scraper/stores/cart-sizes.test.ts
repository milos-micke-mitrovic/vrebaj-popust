import { describe, it, expect } from "vitest";
import { parseCartSizes } from "./cart-sizes";

const input = (size: string, qty?: string) =>
  `<input type="radio" name="fnc-product-cart-size" class="fnc-product-cart-size "\n data-size="${size}"${qty ? ` data-max-quantity="${qty}"` : ""}>`;
const button = (cls = "") => `<button class="buy-btn fnc-cart-btn  ${cls} " data-size="input[name=fnc-product-cart-size]">`;

describe("parseCartSizes", () => {
  it("reads sizes and totals the pieces left, keeping half and third sizes", () => {
    expect(parseCartSizes(input("42.5", "1") + input("38 2/3", "2") + input("XL", "4") + button())).toEqual({
      sizes: ["42.5", "38 2/3", "XL"],
      stockLeft: 7,
      soldOut: false,
    });
  });

  it("counts a repeated size once and drops sizes with zero pieces", () => {
    const r = parseCartSizes(input("42", "2") + input("42", "2") + input("43", "0"));
    expect(r.sizes).toEqual(["42"]);
    expect(r.stockLeft).toBe(2);
  });

  it("reports unknown stock when any size lacks a quantity", () => {
    expect(parseCartSizes(input("42", "1") + input("43")).stockLeft).toBeNull();
  });

  it("tells a sold-out product from an unrecognized page", () => {
    expect(parseCartSizes(button("disabled"))).toEqual({ sizes: [], stockLeft: null, soldOut: true });
    expect(parseCartSizes("<html></html>").soldOut).toBe(false);
  });
});
