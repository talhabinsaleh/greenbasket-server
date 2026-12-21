import type { NextFunction, Request, Response } from "express";
import { HttpError } from "./http";

// A small in-memory limiter. On serverless it is per instance, which is enough to stop
// someone hammering an endpoint (image uploads, the AI assistant) from one browser.
export function rateLimit({ windowMs, max, message }: { windowMs: number; max: number; message: string }) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, _res: Response, next: NextFunction) => {
    const key = req.user?.id ?? req.ip ?? "unknown";
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + windowMs });
      if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    } else if (++entry.count > max) {
      throw new HttpError(429, message);
    }
    next();
  };
}
