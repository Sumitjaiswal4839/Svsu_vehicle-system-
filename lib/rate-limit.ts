import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Initialize Upstash Redis (Make sure UPSTASH_REDIS_REST_URL & TOKEN are in .env)
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// Create a new ratelimiter, that allows 5 requests per 15 minutes
export const ratelimit = new Ratelimit({
  redis: redis,
  limiter: Ratelimit.slidingWindow(5, "15 m"),
  analytics: true,
  prefix: "@upstash/ratelimit",
});

// Helper function to extract true un-spoofable client IP
export function getClientIp(request: Request): string {
  const headers = request.headers;
  // Never trust raw client-supplied x-forwarded-for blindly unless behind a strict trusted proxy.
  // Use platform specific real IP headers (e.g., Vercel's x-real-ip or Cloudflare's cf-connecting-ip)
  return (
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    "127.0.0.1"
  );
}
