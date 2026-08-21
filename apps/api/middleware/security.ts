import type { MiddlewareHandler } from "hono";

const buckets = new Map<string, number[]>();

const getClientAddress = (c: Parameters<MiddlewareHandler>[0]): string =>
  c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
  c.req.header("x-real-ip") ??
  "unknown";

export function rateLimit(
  key: string,
  windowMs: number,
  max: number,
): MiddlewareHandler {
  return async (c, next) => {
    const address = getClientAddress(c);
    const now = Date.now();
    const bucketKey = `${key}:${address}`;
    const recent = (buckets.get(bucketKey) ?? []).filter(
      (t) => now - t < windowMs,
    );

    if (recent.length >= max) {
      return c.json({ error: "Too many requests. Try again later." }, 429);
    }

    recent.push(now);
    buckets.set(bucketKey, recent);

    await next();
  };
}

export function securityHeaders(): MiddlewareHandler {
  return async (c, next) => {
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Cache-Control", "no-store, no-cache, must-revalidate, private");

    await next();
  };
}

setInterval(
  () => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [key, hits] of buckets) {
      const live = hits.filter((t) => t >= cutoff);
      if (live.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, live);
      }
    }
  },
  10 * 60 * 1000,
);
