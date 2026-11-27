import { NextResponse } from "next/server";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { azureTranscribeAudio, getAzureConfig } from "@/lib/azureFoundry";
import { checkContentLength } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const lengthError = checkContentLength(request, Math.floor(2.5 * 1024 * 1024));
    if (lengthError) return lengthError;

    const ipInfo = getClientIPInfo(request.headers);

    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 2,
      maxPerMinute: 6,
    });
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: error || "Rate limit reached." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file uploaded" }, { status: 400 });
    }

    // Security: 2MB limit (Rule 8)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: "File too large (max 2MB)" }, { status: 400 });
    }

    // Security: File type validation
    const allowedMimeTypes = [
      "audio/mpeg",
      "audio/wav",
      "audio/x-wav",
      "audio/x-m4a",
      "audio/mp4",
      "audio/mp3",
      "audio/webm",
      "audio/ogg",
    ];
    if (!allowedMimeTypes.includes(file.type)) {
      return NextResponse.json({ success: false, error: "Invalid audio format" }, { status: 400 });
    }

    const { endpoint, apiKey, audioModel } = getAzureConfig();

    if (!endpoint || !apiKey) {
      return NextResponse.json({ success: false, error: "Azure Foundry credentials not configured" }, { status: 500 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const text = await azureTranscribeAudio({
      buffer,
      filename: file.name || "audio.mp3",
      mimeType: file.type,
      timeoutMs: 60000,
    });

    return NextResponse.json({ success: true, text, model: audioModel });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Audio API] Error:", msg);
    return NextResponse.json({ success: false, error: "Audio transcription failed" }, { status: 500 });
  }
}
