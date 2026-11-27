import { NextResponse } from "next/server";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { azureChatCompletion, getAzureConfig } from "@/lib/azureFoundry";
import { checkContentLength } from "@/lib/requestGuard";

const MAX_CONCURRENT_YOLO = 2;
const YOLO_TIMEOUT_MS = 180_000; // 3-minute safety timeout for slower VPS CPUs

const globalForYolo = globalThis as unknown as { activeYoloJobs?: number };
if (typeof globalForYolo.activeYoloJobs !== "number") {
  globalForYolo.activeYoloJobs = 0;
}

export async function POST(request: Request) {
  let tempFilePath = "";
  let acquiredYoloSlot = false;

  try {
    // Reject oversized multipart payloads before buffering into Node RAM
    const lengthError = checkContentLength(request, Math.floor(2.5 * 1024 * 1024));
    if (lengthError) return lengthError;

    const ipInfo = getClientIPInfo(request.headers);

    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 2,
      maxPerMinute: 6,
    });
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: error || "Daily global API budget limit reached." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const engine = formData.get("engine") as string | null;
    const targetObject = formData.get("targetObject") as string | null;
    const prompt = formData.get("prompt") as string | null;

    if (!file || !engine) {
      return NextResponse.json({ success: false, error: "Missing parameters" }, { status: 400 });
    }

    // 1. Image Size Security Validation (Rule 5 & Rule 8)
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json(
        { success: false, error: "Security Exception: Image file size exceeds the 2 MB threshold." },
        { status: 400 }
      );
    }

    // 2. Image Type Security Validation (Rule 8)
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    const ext = path.extname(file.name || "").toLowerCase();
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    if (!allowedMimeTypes.includes(file.type) && !allowedExtensions.includes(ext)) {
      return NextResponse.json(
        { success: false, error: "Security Exception: Invalid file type. Only JPEG, PNG, and WEBP images are permitted." },
        { status: 400 }
      );
    }

    // 3. Engine Parameter Validation (accept 'azure' and legacy 'gemini' alias for Vision LLM)
    const allowedEngines = ["azure", "gemini", "yolo", "tesseract"];
    if (!allowedEngines.includes(engine)) {
      return NextResponse.json({ success: false, error: "Security Exception: Unsupported engine type." }, { status: 400 });
    }

    // 4. Input Sanitization (Rule 8)
    const sanitizedTarget = (targetObject || "")
      .trim()
      .slice(0, 50)
      .replace(/[^\w\s,-]/g, "");

    const sanitizedPrompt = (prompt || "").trim().slice(0, 1000);

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (engine === "azure" || engine === "gemini") {
      const { endpoint, apiKey, chatModel } = getAzureConfig();

      if (!endpoint || !apiKey) {
        return NextResponse.json(
          { success: false, error: "Azure Foundry credentials are not configured." },
          { status: 500 }
        );
      }

      const base64Data = buffer.toString("base64");
      const mimeType = allowedMimeTypes.includes(file.type) ? file.type : "image/jpeg";
      const dataUrl = `data:${mimeType};base64,${base64Data}`;

      const text = await azureChatCompletion({
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: sanitizedPrompt || "Read this image. Provide a detailed, professional description.",
              },
              {
                type: "image_url",
                image_url: { url: dataUrl },
              },
            ],
          },
        ],
        temperature: 0.15,
        maxTokens: 1200,
        timeoutMs: 25000,
      });

      return NextResponse.json({ success: true, text, model: chatModel });
    }

    if (engine === "yolo") {
      // Concurrency semaphore prevents PyTorch fork-bomb OOM on concurrent requests
      if ((globalForYolo.activeYoloJobs ?? 0) >= MAX_CONCURRENT_YOLO) {
        return NextResponse.json(
          {
            success: false,
            error: "Vision segmentation engine is currently busy. Please wait a few seconds and retry.",
          },
          { status: 429 }
        );
      }

      globalForYolo.activeYoloJobs = (globalForYolo.activeYoloJobs ?? 0) + 1;
      acquiredYoloSlot = true;

      const tempDir = path.join(os.tmpdir(), "opencode");
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

      const safeFilename = (file.name || "upload.jpg").replace(/[^\w.-]/g, "") || "upload.jpg";
      tempFilePath = path.join(tempDir, `vision_${Date.now()}_${safeFilename}`);
      await fs.promises.writeFile(tempFilePath, buffer);

      const scriptPath = path.resolve(path.join(process.cwd(), "src/scripts/yolo_ocr.py"));
      const filterArg = sanitizedTarget ? sanitizedTarget : "all";

      const output = await new Promise<string>((resolve, reject) => {
        const child = spawn("python", [scriptPath, tempFilePath, filterArg]);
        let stdout = "";
        let stderr = "";
        let settled = false;

        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            child.kill("SIGKILL");
            reject(new Error("Vision segmentation timed out"));
          }
        }, YOLO_TIMEOUT_MS);

        child.stdout.on("data", (data) => {
          stdout += data.toString();
        });
        child.stderr.on("data", (data) => {
          stderr += data.toString();
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          if (settled) return;
          settled = true;
          if (stderr) console.error("[Vision API] Python stderr:", stderr);
          if (code !== 0) reject(new Error(`Python script exited with code ${code}`));
          else resolve(stdout);
        });
        child.on("error", (err) => {
          clearTimeout(timer);
          if (settled) return;
          settled = true;
          reject(err);
        });
      });

      let cleanOutput = output.trim();
      const firstBrace = cleanOutput.indexOf("{");
      const lastBrace = cleanOutput.lastIndexOf("}");

      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace >= firstBrace) {
        cleanOutput = cleanOutput.slice(firstBrace, lastBrace + 1);
      }

      return NextResponse.json(JSON.parse(cleanOutput));
    }

    return NextResponse.json({ success: false, error: "Invalid engine" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Vision API] Error:", msg);
    return NextResponse.json(
      { success: false, error: "Vision processing failed. Please try again." },
      { status: 500 }
    );
  } finally {
    if (acquiredYoloSlot) {
      globalForYolo.activeYoloJobs = Math.max(0, (globalForYolo.activeYoloJobs ?? 1) - 1);
    }
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      await fs.promises.unlink(tempFilePath).catch(() => {});
    }
  }
}
