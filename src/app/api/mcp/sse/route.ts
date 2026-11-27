import crypto from "crypto";
import { NextResponse } from "next/server";
import { mcpConnections, broadcastMcpLog } from "@/lib/mcpRegistry";
import { getClientIPInfo, incrementAndCheckGlobalLimit } from "@/lib/globalLimiter";

const MAX_SSE_CONNECTIONS = 20;
const MAX_SSE_PER_IP = 3;
const SSE_TTL_MS = 10 * 60 * 1000; // Auto-close idle SSE streams after 10 minutes

export async function GET(request: Request) {
  const ipInfo = getClientIPInfo(request.headers);

  // Enforce burst & daily cap on new SSE handshakes
  const { allowed, error } = incrementAndCheckGlobalLimit(ipInfo, { cost: 1, maxPerMinute: 10 });
  if (!allowed) {
    return NextResponse.json({ error: error || "Rate limit exceeded." }, { status: 429 });
  }

  // Enforce global & per-IP open SSE connection limits (prevents Slowloris / memory DoS)
  if (mcpConnections.size >= MAX_SSE_CONNECTIONS) {
    return NextResponse.json(
      { error: "Too many active MCP SSE connections. Please retry later." },
      { status: 503 }
    );
  }

  let ipOpenCount = 0;
  mcpConnections.forEach((conn) => {
    if (conn.ip === ipInfo.ip) ipOpenCount += 1;
  });
  if (ipOpenCount >= MAX_SSE_PER_IP) {
    return NextResponse.json(
      { error: "Maximum concurrent MCP SSE sessions reached for your IP." },
      { status: 429 }
    );
  }

  const sessionId = `mcp-${crypto.randomUUID()}`;

  const cleanup = () => {
    const conn = mcpConnections.get(sessionId);
    if (conn) {
      if (conn.keepAliveInterval) clearInterval(conn.keepAliveInterval);
      if (conn.ttlTimeout) clearTimeout(conn.ttlTimeout);
      mcpConnections.delete(sessionId);
    }
  };

  const stream = new ReadableStream({
    start(controller) {
      const intervalId = setInterval(() => {
        try {
          controller.enqueue(new TextEncoder().encode(`:keep-alive\n\n`));
        } catch {
          cleanup();
        }
      }, 15000);

      const ttlTimeout = setTimeout(() => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Ignore already-closed stream
        }
        broadcastMcpLog("warning", `[Session ${sessionId}] Closed automatically after idle TTL.`);
      }, SSE_TTL_MS);

      mcpConnections.set(sessionId, {
        id: sessionId,
        ip: ipInfo.ip,
        controller,
        createdAt: Date.now(),
        keepAliveInterval: intervalId,
        ttlTimeout,
      });

      console.log(`[MCP Server] Client established session '${sessionId}' via SSE`);
      broadcastMcpLog("info", `[Session ${sessionId}] SSE Channel handshake established.`);

      const endpointChunk = `event: endpoint\ndata: /api/mcp/message?sessionId=${sessionId}\n\n`;
      controller.enqueue(new TextEncoder().encode(endpointChunk));

      broadcastMcpLog(
        "rpc_out",
        `[Session ${sessionId}] Broadcasted active POST endpoint: /api/mcp/message?sessionId=${sessionId}`
      );
    },
    cancel() {
      cleanup();
      console.log(`[MCP Server] Client session '${sessionId}' closed`);
      broadcastMcpLog("warning", `[Session ${sessionId}] Client disconnected. Closed SSE thread.`);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
export const dynamic = "force-dynamic";
