import { NextRequest, NextResponse } from 'next/server';

const MCP_BASE_URL = 'https://gwmcp.lkcoffee.com/order/user/mcp';

interface McpCallParams {
  tool: string;
  args: Record<string, unknown>;
  token: string;
}

/**
 * Send a JSON-RPC 2.0 request to the MCP server
 */
async function mcpRequest(
  method: string,
  params: Record<string, unknown> | null,
  token: string,
  sessionId: string | null,
  id?: number
): Promise<{ data: unknown; sessionId: string | null; error?: string }> {
  const body: Record<string, unknown> = {
    jsonrpc: '2.0',
    method,
  };
  if (params !== null) {
    body.params = params;
  }
  if (id !== undefined) {
    body.id = id;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream',
    'Authorization': `Bearer ${token}`,
  };
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId;
  }

  const response = await fetch(MCP_BASE_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const newSessionId = response.headers.get('mcp-session-id') || sessionId;

  if (response.status === 204) {
    return { data: null, sessionId: newSessionId };
  }

  // Handle non-OK responses
  if (!response.ok) {
    let errorMsg = `MCP server returned ${response.status}`;
    try {
      const errorBody = await response.text();
      if (errorBody) {
        try {
          const parsed = JSON.parse(errorBody);
          errorMsg = parsed.message || parsed.error || parsed.msg || errorBody;
        } catch {
          errorMsg = errorBody;
        }
      }
    } catch {
      // ignore parse errors
    }
    return { data: null, sessionId: newSessionId, error: errorMsg };
  }

  const contentType = response.headers.get('content-type') || '';

  // Handle SSE response
  if (contentType.includes('text/event-stream')) {
    const text = await response.text();
    // Parse SSE events - look for the result event
    const lines = text.split('\n');
    let resultData = null;
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          const parsed = JSON.parse(line.slice(6));
          if (parsed.result || parsed.id !== undefined) {
            resultData = parsed;
          }
        } catch {
          // skip non-JSON lines
        }
      }
    }
    return { data: resultData, sessionId: newSessionId };
  }

  // Handle JSON response
  try {
    const data = await response.json();
    return { data, sessionId: newSessionId };
  } catch {
    const text = await response.text().catch(() => '');
    return { data: null, sessionId: newSessionId, error: text || 'Failed to parse response' };
  }
}

/**
 * Execute a full MCP tool call flow:
 * 1. Initialize
 * 2. Send initialized notification
 * 3. Call the tool
 */
async function executeMcpToolCall(params: McpCallParams): Promise<{ result?: unknown; error?: string }> {
  const { tool, args, token } = params;

  // Step 1: Initialize
  const initResult = await mcpRequest(
    'initialize',
    {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: {
        name: 'coffee-order-client',
        version: '1.0.0',
      },
    },
    token,
    null,
    1
  );

  if (initResult.error) {
    return { error: initResult.error };
  }

  const sessionId = initResult.sessionId;

  // Step 2: Send initialized notification (ignore errors for notifications)
  await mcpRequest(
    'notifications/initialized',
    {},
    token,
    sessionId
  );

  // Step 3: Call the tool
  const callResult = await mcpRequest(
    'tools/call',
    {
      name: tool,
      arguments: args,
    },
    token,
    sessionId,
    2
  );

  if (callResult.error) {
    return { error: callResult.error };
  }

  return { result: callResult.data };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { tool, args, token } = body as McpCallParams;

    if (!tool || !args || !token) {
      return NextResponse.json(
        { error: '缺少必要参数: tool, args, token' },
        { status: 400 }
      );
    }

    const { result, error } = await executeMcpToolCall({ tool, args, token });

    if (error) {
      return NextResponse.json({ error, success: false }, { status: 500 });
    }

    // Extract the actual data from JSON-RPC response
    const jsonRpcResult = result as {
      result?: {
        content?: Array<{ type: string; text: string }>;
      };
      error?: { code: number; message: string };
    } | null;

    if (jsonRpcResult?.error) {
      return NextResponse.json(
        { error: jsonRpcResult.error.message, code: jsonRpcResult.error.code, success: false },
        { status: 500 }
      );
    }

    // MCP tools/call returns content array with text items
    if (jsonRpcResult?.result?.content) {
      const textContent = jsonRpcResult.result.content
        .filter((c: { type: string }) => c.type === 'text')
        .map((c: { text: string }) => c.text)
        .join('\n');

      try {
        const parsed = JSON.parse(textContent);
        return NextResponse.json(parsed);
      } catch {
        return NextResponse.json({ data: textContent, success: true });
      }
    }

    return NextResponse.json(result || { success: true });
  } catch (error) {
    console.error('MCP proxy error:', error);
    const message = error instanceof Error ? error.message : '未知错误';
    return NextResponse.json(
      { error: `MCP 调用失败: ${message}`, success: false },
      { status: 500 }
    );
  }
}
