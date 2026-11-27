import { NextResponse } from "next/server";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { azureChatCompletion, getAzureConfig } from "@/lib/azureFoundry";
import { readJsonWithLimit } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const ipInfo = getClientIPInfo(request.headers);

    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 1,
      maxPerMinute: 10,
    });
    if (!allowed) {
      return NextResponse.json({ success: false, error }, { status: 429 });
    }

    const { data: body, errorResponse } = await readJsonWithLimit<{
      text?: unknown;
      prompt?: unknown;
      temperature?: unknown;
    }>(request, 48 * 1024);
    if (errorResponse || !body) {
      return errorResponse!;
    }
    const { text, prompt, temperature } = body;

    // Security: sanitize and limit
    const sanitizedText = String(text || "").trim().slice(0, 15000);
    const sanitizedPrompt = String(prompt || "Structure this into notes").trim().slice(0, 1000);

    if (!sanitizedText) {
      return NextResponse.json({ success: false, error: "Missing transcription text" }, { status: 400 });
    }

    const { endpoint, apiKey, chatModel } = getAzureConfig();
    if (!endpoint || !apiKey) {
      return NextResponse.json({ success: false, error: "Azure Foundry credentials not configured" }, { status: 500 });
    }

    const parsedTemp = Number.parseFloat(String(temperature ?? ""));
    const structuredText = await azureChatCompletion({
      messages: [
        {
          role: "system",
          content: "You are an expert note-taking and document structuring assistant. Follow the user's formatting instructions accurately.",
        },
        {
          role: "user",
          content: `Here is the transcribed text:\n${sanitizedText}\n\nInstructions: ${sanitizedPrompt}`,
        },
      ],
      temperature: Number.isFinite(parsedTemp) ? parsedTemp : 0.3,
      maxTokens: 1500,
      timeoutMs: 30000,
    });

    return NextResponse.json({ success: true, text: structuredText, model: chatModel });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Audio Structure API] Error:", msg);
    return NextResponse.json({ success: false, error: "Failed to structure notes" }, { status: 500 });
  }
}
