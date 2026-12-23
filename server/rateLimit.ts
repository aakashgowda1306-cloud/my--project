/** In-memory fixed-window limiter. Returns true when the call is allowed. */
export function createLimiter(limit: number, windowMs: number): (key: string, nowMs: number) => boolean {
  const hits = new Map<string, { start: number; count: number }>();
  return (key, nowMs) => {
    const h = hits.get(key);
    if (!h || nowMs - h.start >= windowMs || nowMs < h.start) {
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (nowMs - v.start >= windowMs) hits.delete(k);
      }
      hits.set(key, { start: nowMs, count: 1 });
      return true;
    }
    if (h.count >= limit) return false;
    h.count++;
    return true;
  };
}
