import { NextResponse } from "next/server";

/**
 * Rejects requests whose Content-Length exceeds maxBytes before buffering body into memory.
 * Also supports safe JSON reading with a hard byte cap when Content-Length is absent.
 */
export function checkContentLength(request: Request, maxBytes: number): NextResponse | null {
  const raw = request.headers.get("content-length");
  if (raw) {
    const len = Number.parseInt(raw, 10);
    if (Number.isFinite(len) && len > maxBytes) {
      return NextResponse.json(
        {
          success: false,
          error: `Payload too large. Maximum allowed size is ${Math.round(maxBytes / 1024)} KB.`,
        },
        { status: 413 }
      );
    }
  }
  return null;
}

export async function readJsonWithLimit<T = Record<string, unknown>>(
  request: Request,
  maxBytes: number = 64 * 1024
): Promise<{ data?: T; errorResponse?: NextResponse }> {
  const headerErr = checkContentLength(request, maxBytes);
  if (headerErr) {
    return { errorResponse: headerErr };
  }

  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          error: `Payload too large. Maximum allowed size is ${Math.round(maxBytes / 1024)} KB.`,
        },
        { status: 413 }
      ),
    };
  }

  try {
    const data = JSON.parse(text) as T;
    return { data };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: "Invalid JSON payload" },
        { status: 400 }
      ),
    };
  }
}
