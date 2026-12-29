/**
 * Size picker shared by N Sport and Intersport (same shop platform): one
 * <input class="fnc-product-cart-size" data-size="42.5" data-max-quantity="3"> per
 * size in stock. Sold-out sizes aren't rendered at all.
 */
export interface CartSizes {
  sizes: string[];
  // Pieces left across all sizes; null when the page doesn't say.
  stockLeft: number | null;
  // The buy button is disabled, i.e. the product really is sold out. No sizes without
  // this means the markup changed, so the deal must be skipped rather than deleted.
  soldOut: boolean;
}

export function parseCartSizes(html: string): CartSizes {
  const stockBySize = new Map<string, number | null>();

  for (const [tag] of html.matchAll(/<input\b[^>]*>/g)) {
    if (!/class="[^"]*\bfnc-product-cart-size\b/.test(tag)) continue;
    const size = tag.match(/\bdata-size="([^"]*)"/)?.[1].trim();
    // "42", "42.5", "38 2/3", "36-37", "XL", "S/M"
    if (!size || !/^[\dA-Za-z][\dA-Za-z\-/. ]*$/.test(size) || stockBySize.has(size)) continue;
    const quantity = tag.match(/\bdata-max-quantity="(\d+)"/)?.[1];
    if (quantity === "0") continue;
    stockBySize.set(size, quantity ? parseInt(quantity, 10) : null);
  }

  const quantities = [...stockBySize.values()];
  const known = quantities.filter((q): q is number => q !== null);
  return {
    sizes: [...stockBySize.keys()],
    stockLeft: known.length > 0 && known.length === quantities.length ? known.reduce((a, b) => a + b, 0) : null,
    soldOut: /<button\b[^>]*class="[^"]*\bfnc-cart-btn\b[^"]*\bdisabled\b/.test(html),
  };
}
