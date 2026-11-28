import net from "net";
import { logApiUsageToPostgres } from "./db";

interface GlobalLimitState {
  count: number;
  day: string;
  minuteWindowStart: number;
  minuteCount: number;
}

interface IpRecord {
  count: number;
  date: string;
  minuteWindowStart: number;
  minuteCount: number;
}

// Global variable stored in Node server memory context
const state: GlobalLimitState = {
  count: 0,
  day: new Date().toISOString().split("T")[0],
  minuteWindowStart: Date.now(),
  minuteCount: 0,
};

const GLOBAL_DAILY_CAP = 500; // Absolute maximum weighted API units allowed across the site per day
const GLOBAL_MINUTE_CAP = 60; // Anti-botnet burst cap across the entire site per minute
const IP_DAILY_LIMIT = 20; // Maximum weighted API units allowed per unique IP per day
const IP_MINUTE_LIMIT = 15; // Burst limit per IP per minute
const WHITELISTED_IPS = (process.env.WHITELISTED_IPS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const isDevelopment = process.env.NODE_ENV === "development";

export function isIPWhitelisted(ipInput?: string | ClientIPInfo): boolean {
  const rawIp = typeof ipInput === "string" ? ipInput : ipInput?.ip || "unknown";
  const trustedProxy = typeof ipInput === "string" ? false : Boolean(ipInput?.trustedProxy);

  let clientIP = rawIp;
  if (clientIP === "::1" || clientIP === "::ffff:127.0.0.1") clientIP = "127.0.0.1";

  return (
    (trustedProxy && WHITELISTED_IPS.includes(clientIP)) ||
    (isDevelopment && clientIP === "127.0.0.1")
  );
}

// Memory registry to track query frequencies per IP address
const ipRegistry: Record<string, IpRecord> = {};

export interface ClientIPInfo {
  ip: string;
  trustedProxy: boolean;
}

export interface RateLimitOptions {
  cost?: number;
  maxPerMinute?: number;
  endpoint?: string;
  summary?: string;
}

export function incrementAndCheckGlobalLimit(
  ipInput?: string | ClientIPInfo,
  options?: RateLimitOptions
): { allowed: boolean; currentCount: number; error?: string } {
  const now = Date.now();
  const today = new Date(now).toISOString().split("T")[0];
  const cost = Math.max(1, Math.min(10, Math.floor(options?.cost ?? 1)));
  const ipPerMinLimit = Math.max(1, Math.floor(options?.maxPerMinute ?? IP_MINUTE_LIMIT));

  // 1. Reset daily counters if a new calendar day has started
  if (state.day !== today) {
    state.count = 0;
    state.day = today;
    for (const key in ipRegistry) {
      delete ipRegistry[key];
    }
    console.log(`[RATE LIMITER] New calendar day detected (${today}). Reset all rate limiter registries.`);
  }

  // 2. Reset site-wide 60s burst window if elapsed
  if (now - state.minuteWindowStart >= 60_000) {
    state.minuteWindowStart = now;
    state.minuteCount = 0;
  }

  // 3. Normalize client IP and trust level
  const rawIp = typeof ipInput === "string" ? ipInput : ipInput?.ip || "unknown";
  let clientIP = rawIp;
  if (clientIP === "::1" || clientIP === "::ffff:127.0.0.1") clientIP = "127.0.0.1";

  // Only honor IP whitelist if request came via verified Cloudflare header (or local dev loopback)
  const isWhitelisted = isIPWhitelisted(ipInput);

  // 4. Enforce per-IP burst + daily limits
  if (clientIP !== "unknown" && !isWhitelisted) {
    if (!ipRegistry[clientIP] || ipRegistry[clientIP].date !== today) {
      ipRegistry[clientIP] = {
        count: 0,
        date: today,
        minuteWindowStart: now,
        minuteCount: 0,
      };
    }

    const rec = ipRegistry[clientIP];
    if (now - rec.minuteWindowStart >= 60_000) {
      rec.minuteWindowStart = now;
      rec.minuteCount = 0;
    }

    if (rec.minuteCount + 1 > ipPerMinLimit) {
      console.warn(`[RATE LIMITER] Burst limit breached for client ${clientIP} (${rec.minuteCount} / ${ipPerMinLimit} per min).`);
      return {
        allowed: false,
        currentCount: state.count,
        error: "Too many requests in a short period. Please wait a minute and try again.",
      };
    }

    if (rec.count + cost > IP_DAILY_LIMIT) {
      console.warn(`[RATE LIMITER] IP daily limit breached for client ${clientIP} (${rec.count} / ${IP_DAILY_LIMIT}).`);
      return {
        allowed: false,
        currentCount: state.count,
        error: "Individual IP daily query threshold exceeded. Please try again tomorrow.",
      };
    }
  }

  // 5. Enforce site-wide burst + daily budget caps
  if (!isWhitelisted && state.minuteCount + 1 > GLOBAL_MINUTE_CAP) {
    console.warn(`[RATE LIMITER] Global minute burst cap breached (${state.minuteCount} / ${GLOBAL_MINUTE_CAP}).`);
    return {
      allowed: false,
      currentCount: state.count,
      error: "Service is experiencing high traffic. Please retry in a minute.",
    };
  }

  if (!isWhitelisted && state.count + cost > GLOBAL_DAILY_CAP) {
    console.warn(`[RATE LIMITER] Global budget limit breached (${state.count} / ${GLOBAL_DAILY_CAP}).`);
    return {
      allowed: false,
      currentCount: state.count,
      error: "Website daily API budget limit reached. Please try again tomorrow.",
    };
  }

  // 6. Commit counters
  if (clientIP !== "unknown" && !isWhitelisted) {
    ipRegistry[clientIP].minuteCount += 1;
    ipRegistry[clientIP].count += cost;
    console.log(`[RATE LIMITER] IP ${clientIP} daily units: ${ipRegistry[clientIP].count} / ${IP_DAILY_LIMIT} (burst ${ipRegistry[clientIP].minuteCount}/${ipPerMinLimit})`);
  }

  if (!isWhitelisted) {
    state.minuteCount += 1;
    state.count += cost;
    console.log(`[RATE LIMITER] Request authorized (cost=${cost}). Global daily usage: ${state.count} / ${GLOBAL_DAILY_CAP}`);
  }

  // 7. Non-blocking asynchronous persistence to PostgreSQL (updates ip_limits, global_budget, api_activity_logs)
  if (clientIP !== "unknown") {
    logApiUsageToPostgres({
      ip: clientIP,
      cost,
      endpoint: options?.endpoint || "api",
      summary: options?.summary || "API request processed",
    }).catch((dbErr: unknown) => {
      const msg = dbErr instanceof Error ? dbErr.message : String(dbErr);
      console.warn(`[RATE LIMITER] PostgreSQL logging background error: ${msg}`);
    });
  }

  return { allowed: true, currentCount: state.count };
}

export function getIPCount(ipAddress?: string): number {
  const today = new Date().toISOString().split("T")[0];
  let clientIP = ipAddress || "unknown";
  if (clientIP === "::1" || clientIP === "::ffff:127.0.0.1") clientIP = "127.0.0.1";
  const isWhitelisted = WHITELISTED_IPS.includes(clientIP) || (isDevelopment && clientIP === "127.0.0.1");

  if (clientIP === "unknown" || isWhitelisted) {
    return 0;
  }

  if (ipRegistry[clientIP] && ipRegistry[clientIP].date === today) {
    return ipRegistry[clientIP].count;
  }

  return 0;
}

export function getClientIPInfo(headers: Headers): ClientIPInfo {
  // 1. Cloudflare connecting IP header (only trusted proxy source for whitelisting)
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp && net.isIP(cfIp) !== 0) {
    return {
      ip: cfIp === "::1" ? "127.0.0.1" : cfIp,
      trustedProxy: true,
    };
  }

  // 2. Reverse proxy headers (Nginx / load balancer) - validated as real IP, not whitelist-trusted
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && net.isIP(realIp) !== 0) {
    return {
      ip: realIp === "::1" ? "127.0.0.1" : realIp,
      trustedProxy: false,
    };
  }

  // 3. Forward proxy chain
  const xForwardedFor = headers.get("x-forwarded-for");
  if (xForwardedFor) {
    const clientIp = xForwardedFor.split(",")[0].trim();
    if (clientIp && net.isIP(clientIp) !== 0) {
      return {
        ip: clientIp === "::1" ? "127.0.0.1" : clientIp,
        trustedProxy: false,
      };
    }
  }

  return { ip: "127.0.0.1", trustedProxy: false };
}

export function getClientIP(headers: Headers): string {
  return getClientIPInfo(headers).ip;
}
