import { NextResponse } from "next/server";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { azureChatCompletion, getAzureConfig } from "@/lib/azureFoundry";
import { readJsonWithLimit } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const ipInfo = getClientIPInfo(request.headers);

    // 1. Enforce IP Burst, IP Daily, and Global Daily Rate-Limiting
    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 1,
      maxPerMinute: 10,
    });
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: error || "Daily global API budget limit reached. Please try again tomorrow." },
        { status: 429 }
      );
    }

    const { data: body, errorResponse } = await readJsonWithLimit<{
      text?: unknown;
      prompt?: unknown;
      temperature?: unknown;
    }>(request, 48 * 1024);
    if (errorResponse || !body) {
      return errorResponse!;
    }
    const { temperature } = body;

    if (!body.text || !body.prompt) {
      return NextResponse.json(
        { success: false, error: "Missing required parameters: text or prompt" },
        { status: 400 }
      );
    }

    // Security Validation & Sanitization (Rule 8)
    const text = String(body.text).slice(0, 15000);
    const prompt = String(body.prompt).trim().slice(0, 1000);

    const { endpoint, apiKey, chatModel } = getAzureConfig();

    if (!endpoint || !apiKey) {
      return NextResponse.json(
        { success: false, error: "Azure Foundry credentials are not configured on server" },
        { status: 500 }
      );
    }

    const systemInstruction =
      "You are an elite, high-performance Document Intelligence AI assistant. " +
      "Your objective is to read the raw extracted OCR text provided by the user, and process/restructure it strictly following their custom instruction prompt. " +
      "Do not invent details, do not guess missing values, and do not hallucinate. Be accurate, clear, and professional. Adopt the exact style, markdown format, or language requested by the user's prompt.";

    console.log(`[Vision AI API] Querying Azure Foundry (${chatModel}) for post-processing: "${prompt.slice(0, 40)}..."`);

    const parsedTemp = Number.parseFloat(String(temperature ?? ""));
    const resultText = await azureChatCompletion({
      messages: [
        { role: "system", content: systemInstruction },
        {
          role: "user",
          content: `RAW OCR EXTRACTED TEXT:\n"""\n${text}\n"""\n\nUSER PROCESSING INSTRUCTIONS:\n"${prompt}"`,
        },
      ],
      temperature: Number.isFinite(parsedTemp) ? parsedTemp : 0.3,
      maxTokens: 1500,
      timeoutMs: 25000,
    });

    return NextResponse.json({
      success: true,
      text: resultText,
      model: chatModel,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Vision AI API] Exception in post-processor:", msg);
    return NextResponse.json(
      { success: false, error: "Failed to post-process extracted text" },
      { status: 500 }
    );
  }
}
