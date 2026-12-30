import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRetry } from "./fetch-retry";

const answers = (...list: (number | Error)[]) => {
  const mock = vi.fn(async () => {
    const next = list.shift()!;
    if (next instanceof Error) throw next;
    return new Response(null, { status: next });
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};
afterEach(() => vi.unstubAllGlobals());

describe("fetchRetry", () => {
  it("recovers from a server error and a lost connection", async () => {
    const mock = answers(500, new TypeError("network"), 200);
    expect((await fetchRetry("/x", undefined, [0, 0])).status).toBe(200);
    expect(mock).toHaveBeenCalledTimes(3);
  });
  it("gives up after the last try and does not repeat a refused request", async () => {
    answers(500, 500, 503);
    expect((await fetchRetry("/x", undefined, [0, 0])).status).toBe(503);
    const mock = answers(403, 200);
    expect((await fetchRetry("/x", undefined, [0, 0])).status).toBe(403);
    expect(mock).toHaveBeenCalledTimes(1);
  });
  it("stops when the request is aborted", async () => {
    const controller = new AbortController();
    const mock = answers(500, 200);
    const request = fetchRetry("/x", { signal: controller.signal }, [5]);
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    expect(mock).toHaveBeenCalledTimes(1);
  });
});
