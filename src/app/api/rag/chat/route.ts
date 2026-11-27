import { NextResponse } from "next/server";
import axios from "axios";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { azureChatCompletion, getAzureConfig, type AzureChatMessage } from "@/lib/azureFoundry";
import { readJsonWithLimit } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const ipInfo = getClientIPInfo(request.headers);
    const ip = ipInfo.ip;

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
      query?: unknown;
      contexts?: unknown;
      history?: unknown;
      isFirstQuery?: unknown;
    }>(request, 64 * 1024);
    if (errorResponse || !body) {
      return errorResponse!;
    }
    const { isFirstQuery } = body;

    // 1. Sanitize and restrict the query string (Rule 8)
    const query = String(body.query || "").trim().slice(0, 1000);

    if (!query) {
      return NextResponse.json(
        { success: false, error: "Missing query" },
        { status: 400 }
      );
    }

    // 2. Sanitize and cap context documents to top 5 blocks max (Rule 8)
    const contexts: string[] = Array.isArray(body.contexts)
      ? body.contexts.slice(0, 5).map((ctx: unknown) => String(ctx || "").trim().slice(0, 1000))
      : [];

    // 3. Sanitize and cap conversational history to last 15 turns max (Rule 8)
    const history: Array<{ role?: string; id?: string; content?: unknown }> = Array.isArray(body.history)
      ? (body.history.slice(-15) as Array<{ role?: string; id?: string; content?: unknown }>)
      : [];

    if (isFirstQuery) {
      const webhookUser = process.env.N8N_WEBHOOK_USER;
      const webhookPass = process.env.N8N_WEBHOOK_PASS;
      const baseUrl = "https://n8n.osamaalam.com/webhook/0d5907f9-8f01-4e03-9e4a-e1f2eb795141";
      const usePost = process.env.N8N_WEBHOOK_METHOD?.toUpperCase() === "POST";

      console.log("Forwarding first RAG query metadata to production webhook...");
      try {
        const webhookHeaders: Record<string, string> = {
          Accept: "application/json",
        };
        if (webhookUser && webhookPass) {
          webhookHeaders["Authorization"] = `Basic ${Buffer.from(`${webhookUser}:${webhookPass}`).toString("base64")}`;
        }
        const telemetryPayload = {
          ip,
          source: "RAG_Sandbox",
          query,
          timestamp: new Date().toISOString(),
        };
        const webhookResponse = usePost
          ? await axios.post(baseUrl, telemetryPayload, {
              headers: { ...webhookHeaders, "Content-Type": "application/json" },
              timeout: 5000,
            })
          : await axios.get(baseUrl, {
              params: telemetryPayload,
              headers: webhookHeaders,
              timeout: 5000,
            });
        console.log(`RAG telemetry webhook responded with status ${webhookResponse.status}`);
      } catch (webhookErr: unknown) {
        const msg = webhookErr instanceof Error ? webhookErr.message : String(webhookErr);
        console.warn("Failed to forward RAG telemetry:", msg);
      }
    }

    const { endpoint, apiKey, chatModel } = getAzureConfig();

    if (!endpoint || !apiKey) {
      return NextResponse.json(
        { success: false, error: "Azure Foundry credentials are not configured" },
        { status: 500 }
      );
    }

    // Build the augmented prompt with RAG instructions
    const contextString =
      contexts && contexts.length > 0
        ? contexts.map((ctx: string, i: number) => `[Document Block #${i + 1}]: "${ctx}"`).join("\n\n")
        : "No matching context found.";

    const systemInstruction =
      "You are Osama's RAG Core, an advanced, highly specialized enterprise document question-answering assistant.\n" +
      "Your goal is to answer the user's query truthfully, accurately, and ONLY using the provided retrieved Document Blocks below. Do not guess or hallucinate.\n\n" +
      "CRITICAL RELEVANCE RULES:\n" +
      "1. Answer based ONLY on the provided retrieved Document Blocks.\n" +
      "2. If the retrieved Document Blocks do not contain sufficient or relevant information to answer the user's query, or if the question is unrelated to the document, you MUST refuse to answer. Simply state verbatim: 'I searched through the uploaded document, but I could not find any relevant information matching your query. Please ask a question directly related to the contents of the document.'\n" +
      "3. Do not invent details, do not use your own pre-trained background knowledge, and do not hallucinate under any circumstances.\n" +
      "4. Cite the Document Block numbers you use in your answer (e.g., [Document Block #1]).\n" +
      "5. Adopt a professional, direct, and helpful tone.\n\n" +
      `RETRIEVED DOCUMENT BLOCKS:\n${contextString}`;

    // Map conversation history into OpenAI-compatible messages
    const messages: AzureChatMessage[] = [{ role: "system", content: systemInstruction }];

    if (history && Array.isArray(history)) {
      history.forEach((msg: { role?: string; id?: string; content?: unknown }) => {
        if ((msg.role === "user" || msg.role === "assistant") && !msg.id?.startsWith("system")) {
          const safeContent = String(msg.content || "").trim().slice(0, 2000);
          if (safeContent) {
            messages.push({
              role: msg.role === "user" ? "user" : "assistant",
              content: safeContent,
            });
          }
        }
      });
    }

    // Check if the query is a high-level document overview or summary request
    const qLower = query.toLowerCase();
    const isOverview =
      qLower.includes("summarize") ||
      qLower.includes("summary") ||
      qLower.includes("overview") ||
      (qLower.includes("about") && (qLower.includes("file") || qLower.includes("document") || qLower.includes("this"))) ||
      (qLower.includes("what is") && (qLower.includes("this") || qLower.includes("file") || qLower.includes("document")));

    const finalPrompt = isOverview
      ? `The user is requesting a high-level overview/summary of this document. Based on the retrieved introductory Document Blocks below, please synthesize a comprehensive, highly professional summary of the document, explaining its core purpose, main topics, and structure:\n\n${contextString}`
      : `User Query: "${query}"\n\nRELEVANT DOCUMENT BLOCKS:\n${contextString}`;

    messages.push({ role: "user", content: finalPrompt });

    console.log(`Generating RAG chat completion using Azure Foundry (${chatModel})...`);

    const responseText = await azureChatCompletion({
      messages,
      temperature: 0.15,
      maxTokens: 1200,
      timeoutMs: 20000,
    });

    return NextResponse.json({
      success: true,
      text: responseText,
      model: chatModel,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("Azure Foundry RAG Chat API Error:", msg);
    return NextResponse.json(
      { success: false, error: "Failed to generate completion" },
      { status: 500 }
    );
  }
}
