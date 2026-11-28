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

    // Forward payload to n8n "Website Inbound Leads (Rate Limited + Resend Alert)" webhook
    const baseUrl =
      process.env.N8N_CONTACT_WEBHOOK_URL ||
      "https://n8n.osamaalam.com/webhook/contact-submission";
    const webhookSecret = process.env.N8N_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.warn("[CONTACT] N8N_WEBHOOK_SECRET is not configured in server environment.");
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(webhookSecret
        ? {
            Authorization: `Bearer ${webhookSecret}`,
            "x-webhook-secret": `Bearer ${webhookSecret}`,
          }
        : {}),
    };

    const payload = {
      name,
      email,
      organization_name: service,
      organization_email: email,
      message,
      ip_address: ipInfo.ip,
      _gotcha: "",
    };

    let webhookDelivered = false;
    try {
      const response = await axios.post(baseUrl, payload, {
        headers,
        timeout: 8000,
      });
      webhookDelivered = response.status >= 200 && response.status < 300;
      console.log("n8n Inbound Leads webhook response status:", response.status, response.data);
    } catch (webhookError: unknown) {
      const msg = webhookError instanceof Error ? webhookError.message : String(webhookError);
      console.warn("n8n Inbound Leads webhook notification failed:", msg);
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
