import { NextResponse } from "next/server";
import axios from "axios";
import net from "net";
import { getIPCount, getClientIPInfo, isIPWhitelisted } from "@/lib/globalLimiter";
import { logApiUsageToPostgres } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const queryIp = (searchParams.get("ip") || "").trim();

    // Standardize proxy and secure Cloudflare headers (Rule 8)
    const ipInfo = getClientIPInfo(request.headers);
    const detectedIp = ipInfo.ip;
    const whitelisted = isIPWhitelisted(ipInfo);

    // Strict IP validation via Node's net.isIP to block malformed strings or path injection
    const ip = queryIp && net.isIP(queryIp) !== 0 ? queryIp : detectedIp;

    // For localhost/private network development, detect the public IP via freeipapi.com
    if (
      detectedIp === "127.0.0.1" ||
      detectedIp === "::1" ||
      detectedIp.startsWith("10.") ||
      detectedIp.startsWith("192.168.")
    ) {
      const res = await axios.get("https://freeipapi.com/api/json/", {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
        timeout: 4000,
      });
      const resolvedIp = res.data.ipAddress || "127.0.0.1";
      return NextResponse.json({
        ip: resolvedIp,
        city: res.data.cityName || "Local Dev",
        country_name: res.data.countryName || "Workspace",
        usageCount: getIPCount(detectedIp),
        isWhitelisted: whitelisted,
      });
    }

    // In production, query details for the validated client IP via freeipapi.com
    const url = `https://freeipapi.com/api/json/${encodeURIComponent(ip)}`;
    const res = await axios.get(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      timeout: 4000,
    });
    const resolvedIp = res.data.ipAddress || ip;
    const city = res.data.cityName || "Unknown City";
    const country = res.data.countryName || "Unknown Country";

    // Non-blocking visit audit logging to PostgreSQL
    logApiUsageToPostgres({
      ip: resolvedIp,
      cost: 0,
      endpoint: "/visit",
      summary: `Visitor geo handshake: ${city}, ${country}`,
    }).catch(() => {});

    return NextResponse.json({
      ip: resolvedIp,
      city,
      country_name: country,
      usageCount: getIPCount(detectedIp),
      isWhitelisted: whitelisted,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Vision IP API] Error retrieving IP geo via freeipapi.com:", msg);
    return NextResponse.json({
      ip: "0.0.0.0",
      city: "Unknown Region",
      country_name: "Blocked",
      usageCount: 0,
      isWhitelisted: false,
    });
  }
}
