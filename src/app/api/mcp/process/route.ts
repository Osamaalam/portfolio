import { NextResponse } from "next/server";
import { searchICD, analyzeClinicalReport } from "@/lib/icdService";
import { incrementAndCheckGlobalLimit, getClientIPInfo } from "@/lib/globalLimiter";
import { readJsonWithLimit } from "@/lib/requestGuard";

export async function POST(request: Request) {
  try {
    const ipInfo = getClientIPInfo(request.headers);

    // Rate Limit Security Check
    const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, {
      cost: 1,
      maxPerMinute: 12,
    });
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: error || "Daily API quota reached. Please try again tomorrow." },
        { status: 429 }
      );
    }

    const { data: body, errorResponse } = await readJsonWithLimit<{
      type?: unknown;
      query?: unknown;
      reportText?: unknown;
    }>(request, 32 * 1024);
    if (errorResponse || !body) {
      return errorResponse!;
    }
    const { type, query, reportText } = body;

    if (!type || (type !== "search" && type !== "analyze")) {
      return NextResponse.json(
        { success: false, error: "Invalid execution type. Must be 'search' or 'analyze'." },
        { status: 400 }
      );
    }

    if (type === "search") {
      if (!query || typeof query !== "string") {
        return NextResponse.json(
          { success: false, error: "Missing query string." },
          { status: 400 }
        );
      }

      // Input length security limit
      const cleanQuery = query.trim().slice(0, 500);
      const results = await searchICD(cleanQuery, 5);

      return NextResponse.json({
        success: true,
        type: "search",
        query: cleanQuery,
        results,
      });
    } else {
      if (!reportText || typeof reportText !== "string") {
        return NextResponse.json(
          { success: false, error: "Missing clinical reportText string." },
          { status: 400 }
        );
      }

      // Report size security limit
      const cleanReportText = reportText.trim().slice(0, 3000);
      const analysis = await analyzeClinicalReport(cleanReportText);

      return NextResponse.json({
        success: true,
        type: "analyze",
        summary: analysis.original_summary,
        findings: analysis.findings,
        negations: analysis.negations,
        relationships: analysis.relationships,
      });
    }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[MCP PROCESS API ERROR]:", msg);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred during processing." },
      { status: 500 }
    );
  }
}
