// Deals change once a night, but the same counts and top lists used to be queried on every page
// view, and D1 answers a busy moment with "DB is overloaded", which visitors saw as an error page.
// Results are remembered in two places: this Worker isolate, and Cloudflare's cache, which all
// isolates in a data centre share (it does nothing on *.workers.dev previews or in Node).

const TTL_SECONDS = 5 * 60;
const MAX_ENTRIES = 60; // isolates have 128 MB; a page of deals is ~100 KB

const memory = new Map<string, { value: unknown; at: number }>();

// Only finished values are shared, never promises: on Workers a request must not wait on another's I/O.
function remember(key: string, value: unknown) {
  memory.delete(key);
  memory.set(key, { value, at: Date.now() });
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value!);
}

const sharedCache = () => (globalThis as { caches?: { default?: Cache } }).caches?.default;
const cacheUrl = (key: string) => `https://www.vrebajpopust.rs/__query/${encodeURIComponent(key)}`;

const ISO_DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const reviveDates = (_: string, v: unknown) => (typeof v === "string" && ISO_DATE.test(v) ? new Date(v) : v);

/** Result of `load`, at most ~10 minutes old. If `load` fails, an older result is better than an error. */
export async function cachedQuery<T>(key: string, load: () => Promise<T>): Promise<T> {
  const known = memory.get(key);
  if (known && Date.now() - known.at < TTL_SECONDS * 1000) return known.value as T;

  const cache = sharedCache();
  try {
    const hit = await cache?.match(cacheUrl(key));
    if (hit) {
      const value = JSON.parse(await hit.text(), reviveDates) as T;
      remember(key, value);
      return value;
    }
  } catch { /* the cache is optional */ }

  let value: T;
  try {
    value = await load();
  } catch (err) {
    if (!known) throw err;
    console.warn("query failed, using an older result:", err);
    return known.value as T;
  }
  remember(key, value);
  try {
    await cache?.put(cacheUrl(key), new Response(JSON.stringify(value), { headers: { "Cache-Control": `public, max-age=${TTL_SECONDS}` } }));
  } catch { /* the cache is optional */ }
  return value;
}
