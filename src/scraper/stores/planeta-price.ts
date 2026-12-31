export interface PlanetaPrices {
  price?: number | string;
  price_old?: number | string;
  special_price_extra?: number | string;
}

/**
 * The price before any discount and the price a customer pays, as planetasport.rs shows them.
 * The sale price is in `price` (with `price_old` beside it) or in `special_price_extra` (with the
 * full price in `price`), and Planeta moves products between the two; an extra "-10%" on top of a
 * sale also goes into `special_price_extra`. Missing values arrive as "".
 */
export function planetaPrices(data: PlanetaPrices): { originalPrice: number; salePrice: number } {
  const [price, old, special] = [data.price, data.price_old, data.special_price_extra].map(
    (value) => Math.round(Number(value) || 0)
  );
  return {
    originalPrice: Math.max(price, old),
    salePrice: special > 0 ? Math.min(price, special) : price,
  };
}
