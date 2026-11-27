import { NextResponse } from "next/server";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { azureEmbedTexts, getAzureConfig } from "@/lib/azureFoundry";
import { readJsonWithLimit } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const ipInfo = getClientIPInfo(request.headers);

    // Check total website usage cap first to protect API budget
    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 1,
      maxPerMinute: 12,
    });
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: error || "Website daily API budget limit reached. Please try again tomorrow." },
        { status: 429 }
      );
    }

    const { data: body, errorResponse } = await readJsonWithLimit<{
      texts?: unknown;
      inputType?: unknown;
    }>(request, 96 * 1024);
    if (errorResponse || !body) {
      return errorResponse!;
    }
    const { inputType } = body;
    const rawTexts = body.texts;

    if (!rawTexts || !Array.isArray(rawTexts) || rawTexts.length === 0) {
      return NextResponse.json(
        { success: false, error: "Invalid texts array" },
        { status: 400 }
      );
    }

    // 1. Array Size Security Cap (Rule 8)
    if (rawTexts.length > 60) {
      return NextResponse.json(
        { success: false, error: "Security Exception: Batch size exceeds the 60 text limit." },
        { status: 400 }
      );
    }

    // 2. Element Validation & Individual Length Cap (Rule 8)
    const texts: string[] = rawTexts
      .map((t: unknown) => String(t || "").trim().slice(0, 1000))
      .filter((t: string) => t.length > 0);

    if (texts.length === 0) {
      return NextResponse.json(
        { success: false, error: "No non-empty texts provided" },
        { status: 400 }
      );
    }

    const { endpoint, apiKey, embeddingModel } = getAzureConfig();
    if (!endpoint || !apiKey) {
      return NextResponse.json(
        { success: false, error: "Azure Foundry credentials are not configured" },
        { status: 500 }
      );
    }

    const validInputType =
      inputType === "search_query" || inputType === "search_document"
        ? inputType
        : texts.length === 1
        ? "search_query"
        : "search_document";

    console.log(
      `Generating batch embeddings using Azure Foundry (${embeddingModel}, dim=1024, type=${validInputType}) for ${texts.length} items...`
    );

    const vectors = await azureEmbedTexts({
      texts,
      inputType: validInputType,
      outputDimension: 1024,
      timeoutMs: 20000,
    });

    return NextResponse.json({
      success: true,
      vectors,
      model: embeddingModel,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("Azure Foundry Embeddings API Error:", errMsg);
    return NextResponse.json(
      { success: false, error: "Failed to generate embeddings" },
      { status: 500 }
    );
  }
}
