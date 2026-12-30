// The deals list keeps its filters in the URL; saved filters are simply those query strings.
import { CATEGORY_NAMES, CATEGORY_PATH_NAMES, GENDER_NAMES, STORE_NAMES } from "./display-constants";

export interface DealFilters {
  search: string;
  stores: string[];
  brands: string[];
  genders: string[];
  categories: string[];
  categoryPaths: string[];
  sizes: string[];
  minDiscount: number;
  minPrice: number | null;
  maxPrice: number | null;
}

export function filtersToParams(f: DealFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (f.search) params.set("q", f.search);
  if (f.stores.length) params.set("stores", f.stores.join(","));
  if (f.brands.length) params.set("brands", f.brands.join(","));
  if (f.genders.length) params.set("genders", f.genders.join(","));
  if (f.categories.length) params.set("categories", f.categories.join(","));
  if (f.categoryPaths.length) params.set("catPaths", f.categoryPaths.join(","));
  if (f.sizes.length) params.set("sizes", f.sizes.join(","));
  if (f.minDiscount > 50) params.set("minDiscount", String(f.minDiscount));
  if (f.minPrice !== null) params.set("minPrice", String(f.minPrice));
  if (f.maxPrice !== null) params.set("maxPrice", String(f.maxPrice));
  return params;
}

/** The same filters picked in a different order are one saved filter. */
export function savedFilterKey(f: DealFilters): string {
  const sort = (list: string[]) => [...list].sort();
  return filtersToParams({
    ...f,
    search: f.search.trim(),
    stores: sort(f.stores),
    brands: sort(f.brands),
    genders: sort(f.genders),
    categories: sort(f.categories),
    categoryPaths: sort(f.categoryPaths),
    sizes: sort(f.sizes),
  }).toString();
}

/** Short badge labels for a saved filter, e.g. ["Muškarci", "Patike", "NIKE", "Vel. 45", "70%+"]. */
export function filterLabels(query: string): string[] {
  const params = new URLSearchParams(query);
  const list = (key: string) => params.get(key)?.split(",").filter(Boolean) ?? [];
  const named = (key: string, names: Record<string, string>) => list(key).map((v) => names[v] ?? v);
  const rsd = (key: string, prefix: string) =>
    params.get(key) ? [`${prefix} ${Number(params.get(key)).toLocaleString("sr-RS")} RSD`] : [];
  return [
    ...(params.get("q") ? [`„${params.get("q")}“`] : []),
    ...named("genders", GENDER_NAMES),
    ...named("categories", CATEGORY_NAMES),
    ...named("catPaths", CATEGORY_PATH_NAMES),
    ...list("brands"),
    ...list("sizes").map((s) => `Vel. ${s}`),
    ...named("stores", STORE_NAMES),
    ...(params.get("minDiscount") ? [`${params.get("minDiscount")}%+`] : []),
    ...rsd("minPrice", "Od"),
    ...rsd("maxPrice", "Do"),
  ];
}
