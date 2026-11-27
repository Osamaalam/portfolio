import { NextResponse } from "next/server";
import axios from "axios";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { readJsonWithLimit } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const ipInfo = getClientIPInfo(request.headers);

    // 1. Enforce IP Burst, IP Daily, and Global Daily Rate-Limiting
    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 2,
      maxPerMinute: 3,
    });
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: error || "Rate limit exceeded. Please try again tomorrow." },
        { status: 429 }
      );
    }

    // 2. Reject oversized JSON payloads before buffering
    const { data: body, errorResponse } = await readJsonWithLimit<{
      name?: unknown;
      email?: unknown;
      service?: unknown;
      message?: unknown;
      website?: unknown;
    }>(request, 16 * 1024);
    if (errorResponse || !body) {
      return errorResponse!;
    }

    // 3. Honeypot anti-bot guard (invisible field should always be empty for real humans)
    if (typeof body.website === "string" && body.website.trim().length > 0) {
      console.warn("[CONTACT] Honeypot triggered; silently dropping automated bot submission.");
      return NextResponse.json({
        success: true,
        webhookDelivered: false,
        message: "Lead processed and received successfully",
        timestamp: new Date().toISOString(),
      });
    }

    if (!body.name || !body.email || !body.message) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // 4. Strict Input Length Caps (Rule 8)
    const name = String(body.name).trim().slice(0, 100);
    const email = String(body.email).trim().slice(0, 100);
    const service = String(body.service || "general").trim().slice(0, 50);
    const message = String(body.message).trim().slice(0, 3000);

    // 5. Email Format Security Regex (Rule 8)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, error: "Security Exception: Invalid email format" },
        { status: 400 }
      );
    }

    console.log("=========================================");
    console.log("NEW PORTFOLIO CONTACT SUBMISSION:");
    console.log(`Topic: ${service} | Sender length: ${name.length} | Timestamp: ${new Date().toISOString()}`);
    console.log("=========================================");

    // Forward payload to n8n webhook (GET by default to match current n8n Webhook node; set N8N_WEBHOOK_METHOD=POST to switch)
    const baseUrl = "https://n8n.osamaalam.com/webhook/e99b456d-21d3-4553-92b3-e63809712cac";
    const usePost = process.env.N8N_WEBHOOK_METHOD?.toUpperCase() === "POST";

    const webhookUser = process.env.N8N_WEBHOOK_USER;
    const webhookPass = process.env.N8N_WEBHOOK_PASS;
    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (webhookUser && webhookPass) {
      headers["Authorization"] = `Basic ${Buffer.from(`${webhookUser}:${webhookPass}`).toString("base64")}`;
    }

    const payload = {
      name,
      email,
      service,
      message,
      source: "Portfolio_Website_Hub",
      timestamp: new Date().toISOString(),
    };

    let webhookDelivered = false;
    try {
      const response = usePost
        ? await axios.post(baseUrl, payload, {
            headers: { ...headers, "Content-Type": "application/json" },
            timeout: 5000,
          })
        : await axios.get(baseUrl, {
            params: payload,
            headers,
            timeout: 5000,
          });
      webhookDelivered = response.status >= 200 && response.status < 300;
      console.log("n8n webhook response status:", response.status);
    } catch (webhookError: unknown) {
      const msg = webhookError instanceof Error ? webhookError.message : String(webhookError);
      console.warn("n8n webhook notification failed or offline:", msg);
    }

    return NextResponse.json({
      success: true,
      webhookDelivered,
      message: "Lead processed and received successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("Contact API Error:", msg);
    return NextResponse.json(
      { success: false, error: "An error occurred while processing your request" },
      { status: 500 }
    );
  }
}
