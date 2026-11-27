import axios from "axios";

export type AzureChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface AzureChatMessage {
  role: "system" | "user" | "assistant";
  content: string | AzureChatContentPart[];
}

export interface AzureChatOptions {
  messages: AzureChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormatJson?: boolean;
  timeoutMs?: number;
}

export interface AzureEmbedOptions {
  texts: string[];
  inputType?: "search_document" | "search_query" | "classification" | "clustering";
  outputDimension?: number;
  timeoutMs?: number;
}

export interface AzureAudioOptions {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  timeoutMs?: number;
}

export function getAzureConfig() {
  const endpoint = (process.env.AZURE_ENDPOINT || "").trim().replace(/\/+$/, "");
  const apiKey = (process.env.AZURE_FOUNDRY_API_KEY || "").trim();
  const chatModel = (process.env.AZURE_MODEL_DEPLOYMENT_NAME || "DeepSeek-V4.1-Flash-1017").trim();
  const embeddingModel = (process.env.AZURE_EMBEDDING_MODEL || "Cohere-Embed-V5-Pro").trim();
  const audioModel = (
    process.env.AZURE_AUDIO_MODEL ||
    process.env.AZURE_AUDIO_DEPLOYMENT_NAME ||
    "MAI-Transcribe-2"
  ).trim();

  return { endpoint, apiKey, chatModel, embeddingModel, audioModel };
}

export async function azureChatCompletion(options: AzureChatOptions): Promise<string> {
  const { endpoint, apiKey, chatModel } = getAzureConfig();

  if (!endpoint || !apiKey) {
    throw new Error("Azure Foundry endpoint or API key is not configured");
  }

  const url = `${endpoint}/models/chat/completions?api-version=2024-05-01-preview`;

  const payload: Record<string, unknown> = {
    model: chatModel,
    messages: options.messages,
    max_tokens:
      typeof options.maxTokens === "number" && options.maxTokens > 0
        ? Math.min(4096, Math.floor(options.maxTokens))
        : 1500,
  };

  if (typeof options.temperature === "number" && Number.isFinite(options.temperature)) {
    payload.temperature = Math.min(2, Math.max(0, options.temperature));
  }

  if (options.responseFormatJson) {
    payload.response_format = { type: "json_object" };
  }

  const response = await axios.post(url, payload, {
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
    },
    timeout: options.timeoutMs ?? 25000,
  });

  const text = response.data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Invalid or empty completion response from Azure Foundry");
  }

  return text;
}

export async function azureEmbedTexts(options: AzureEmbedOptions): Promise<number[][]> {
  const { endpoint, apiKey, embeddingModel } = getAzureConfig();

  if (!endpoint || !apiKey) {
    throw new Error("Azure Foundry endpoint or API key is not configured");
  }

  if (!options.texts || options.texts.length === 0) {
    return [];
  }

  const safeTexts = options.texts.slice(0, 60).map((t) => String(t || "").trim().slice(0, 1000));

  const url = `${endpoint}/providers/cohere/v2/embed`;
  const payload = {
    model: embeddingModel,
    texts: safeTexts,
    input_type: options.inputType || (safeTexts.length === 1 ? "search_query" : "search_document"),
    embedding_types: ["float"],
    output_dimension: options.outputDimension ?? 1024,
  };

  const response = await axios.post(url, payload, {
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
      Authorization: `Bearer ${apiKey}`,
    },
    timeout: options.timeoutMs ?? 20000,
  });

  const vectors = response.data?.embeddings?.float;
  if (!Array.isArray(vectors) || vectors.length !== safeTexts.length) {
    throw new Error("Invalid embedding response format from Azure Foundry Cohere endpoint");
  }

  return vectors;
}

export async function azureTranscribeAudio(options: AzureAudioOptions): Promise<string> {
  const { endpoint, apiKey, audioModel } = getAzureConfig();

  if (!endpoint || !apiKey) {
    throw new Error("Azure Foundry endpoint or API key is not configured");
  }

  const blob = new Blob([new Uint8Array(options.buffer)], {
    type: options.mimeType || "audio/mpeg",
  });

  // Use Azure Speech Fast Transcription API for MAI-Transcribe-2 (works directly on Foundry endpoint)
  if (audioModel.toLowerCase().startsWith("mai-transcribe")) {
    const formData = new FormData();
    formData.append("audio", blob, options.filename || "audio.mp3");
    formData.append(
      "definition",
      JSON.stringify({
        enhancedMode: {
          enabled: true,
          model: audioModel,
        },
      })
    );

    const url = `${endpoint}/speechtotext/transcriptions:transcribe?api-version=2025-10-15`;
    const response = await axios.post(url, formData, {
      headers: {
        "api-key": apiKey,
        "Ocp-Apim-Subscription-Key": apiKey,
      },
      timeout: options.timeoutMs ?? 60000,
    });

    const combinedPhrases = response.data?.combinedPhrases;
    if (Array.isArray(combinedPhrases)) {
      const transcript = combinedPhrases
        .map((p: { text?: string }) => (typeof p?.text === "string" ? p.text : ""))
        .join(" ")
        .trim();
      return transcript || "[No speech detected in audio]";
    }

    throw new Error("Invalid transcription response from Azure Foundry MAI-Transcribe-2");
  }

  // Fallback for OpenAI-style Whisper / GPT-4o-Transcribe deployments
  const formData = new FormData();
  formData.append("file", blob, options.filename || "audio.mp3");
  formData.append("model", audioModel);

  const url = `${endpoint}/openai/v1/audio/transcriptions`;
  const response = await axios.post(url, formData, {
    headers: {
      "api-key": apiKey,
    },
    timeout: options.timeoutMs ?? 60000,
  });

  const text = response.data?.text;
  if (typeof text !== "string") {
    throw new Error("Invalid transcription response from Azure Foundry");
  }

  return text.trim() || "[No speech detected in audio]";
}
