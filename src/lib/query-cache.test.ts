import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cachedQuery } from "./query-cache";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("cachedQuery", () => {
  it("asks once, then again after five minutes", async () => {
    const load = vi.fn(async () => 1);
    await cachedQuery("a", load);
    await cachedQuery("a", load);
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    await cachedQuery("a", load);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it("keeps the older result when the database fails, but reports a failure it cannot cover", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fail = async () => Promise.reject(new Error("D1 DB is overloaded"));
    await expect(cachedQuery("b", fail)).rejects.toThrow("overloaded");
    await cachedQuery("b", async () => "deals");
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(await cachedQuery("b", fail)).toBe("deals");
  });
  it("shares results between isolates with dates intact", async () => {
    const store = new Map<string, Response>();
    vi.stubGlobal("caches", {
      default: { match: async (k: string) => store.get(k)?.clone(), put: async (k: string, r: Response) => void store.set(k, r) },
    });
    const createdAt = new Date("2026-12-30T09:00:00.000Z");
    await cachedQuery("c", async () => [{ createdAt }]);
    vi.resetModules();
    const otherIsolate = await import("./query-cache");
    const load = vi.fn();
    expect(await otherIsolate.cachedQuery("c", load)).toEqual([{ createdAt }]);
    expect(load).not.toHaveBeenCalled();
  });
});
