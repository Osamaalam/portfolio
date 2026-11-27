import { NextResponse } from "next/server";
import { mcpLogControllers } from "@/lib/mcpRegistry";
import { getClientIPInfo } from "@/lib/globalLimiter";

const MAX_LOG_STREAMS = 30;
const MAX_LOG_STREAMS_PER_IP = 3;
const LOG_STREAM_TTL_MS = 15 * 60 * 1000; // Auto-close after 15 minutes

export async function GET(request: Request) {
  const ipInfo = getClientIPInfo(request.headers);

  if (mcpLogControllers.size >= MAX_LOG_STREAMS) {
    return NextResponse.json(
      { error: "Too many active MCP log listeners. Please retry later." },
      { status: 503 }
    );
  }

  let ipCount = 0;
  mcpLogControllers.forEach((client) => {
    if (client.ip === ipInfo.ip) ipCount += 1;
  });
  if (ipCount >= MAX_LOG_STREAMS_PER_IP) {
    return NextResponse.json(
      { error: "Too many open log streams from your IP." },
      { status: 429 }
    );
  }

  let registeredController: ReadableStreamDefaultController | null = null;

  const stream = new ReadableStream({
    start(controller) {
      registeredController = controller;
      const ttlTimeout = setTimeout(() => {
        mcpLogControllers.delete(controller);
        try {
          controller.close();
        } catch {
          // Ignore already-closed stream
        }
      }, LOG_STREAM_TTL_MS);

      mcpLogControllers.set(controller, {
        ip: ipInfo.ip,
        controller,
        ttlTimeout,
      });

      console.log(`[MCP Server] Browser registered for real-time traffic log streams.`);

      const initItem = {
        timestamp: new Date().toLocaleTimeString("en-US", { hour12: false }),
        type: "success",
        message: "Successfully connected to real-time MCP Log socket. Awaiting agent handshakes...",
      };
      controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(initItem)}\n\n`));
    },
    cancel(controller) {
      const ctrl = (controller || registeredController) as ReadableStreamDefaultController | null;
      if (ctrl) {
        const entry = mcpLogControllers.get(ctrl);
        if (entry?.ttlTimeout) clearTimeout(entry.ttlTimeout);
        mcpLogControllers.delete(ctrl);
      }
      console.log(`[MCP Server] Browser log stream disconnected.`);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
export const dynamic = "force-dynamic";
