/** GET that tries again after a server error or lost connection; other answers and aborts pass straight through. */
export async function fetchRetry(url: string, init?: RequestInit, delays = [500, 1500]): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= delays.length;
    try {
      const res = await fetch(url, init);
      if (res.status < 500 || last) return res;
    } catch (err) {
      if (last || init?.signal?.aborted) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    init?.signal?.throwIfAborted();
  }
}
