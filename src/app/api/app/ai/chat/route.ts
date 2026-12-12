/**
 * App 端 - AI 对话转发接口（专用于软件端 AI 功能）
 *
 * POST /api/app/ai/chat
 * - HMAC 签名保护（复用 app_clients 凭证，协议同 /api/app/resources/*）
 * - 支持系统人物设定（system 字段由 App 下发）
 * - 多轮对话（messages 数组）
 * - SSE 流式输出（默认，OpenAI 兼容格式原样透传）/ JSON 非流式
 * - 模型由服务端控制（App 不可指定），带降级链：
 *   AI_MODEL env -> agnes-3.0-flash -> agnes-2.5-flash
 *
 * 审计日志（app_activation_logs action='sw_ai_chat'）只记消息条数/用量/流式与否，不记对话内容。
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import {
  AppDatabase,
  checkAppRateLimit,
  getRequestIp,
  logAppAction,
  verifyAppSignature,
} from '@/lib/activation/core';

export const dynamic = 'force-dynamic';

const API_BASE_URL = (process.env.AI_API_BASE_URL || 'https://apihub.agnes-ai.com/v1').replace(/\/+$/, '');
const API_KEY = process.env.AI_API_KEY || '';

/** 模型降级链：env 优先，其后按序兜底（旧 agnes-2.0-flash 已在平台下线） */
function modelCandidates(): string[] {
  const list = [process.env.AI_MODEL || '', 'agnes-3.0-flash', 'agnes-2.5-flash'];
  return [...new Set(list.filter(Boolean))];
}

/** 判定上游错误是否为模型不可用（可降级重试） */
function isModelUnavailable(status: number, text: string): boolean {
  if (status === 503) return true;
  const t = text.toLowerCase();
  return t.includes('model_not_found') || t.includes('no available channel') || t.includes('does not exist');
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** 清洗对话历史：最多保留最近 30 条，单条内容截断 8000 字符 */
function sanitizeMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatMessage[] = [];
  for (const item of raw.slice(-30)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') continue;
    const trimmed = content.trim().slice(0, 8000);
    if (!trimmed) continue;
    out.push({ role, content: trimmed });
  }
  return out;
}

function clampNumber(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number.parseFloat(String(raw ?? ''));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function jsonError(code: string, message: string, status: number) {
  return NextResponse.json({ success: false, code, message }, { status });
}

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request);
  const db: AppDatabase = await getDb();

  // ---- 1. HMAC 签名校验（rawBody 参与签名）----
  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonError('INVALID_BODY', '无法读取请求体', 400);
  }
  const auth = await verifyAppSignature(db, request, rawBody);
  if (!auth.ok) {
    return jsonError(auth.code, auth.error, auth.status);
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return jsonError('INVALID_BODY', '请求体必须是合法 JSON', 400);
  }

  // ---- 2. 限流（AI 成本高：IP 10/min + APP 30/min）----
  if (!checkAppRateLimit(request, auth.appId, 'ai_chat', 10, 30)) {
    return jsonError('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);
  }

  // ---- 3. 参数校验 ----
  const messages = sanitizeMessages(body.messages);
  if (messages.length === 0) {
    return jsonError('INVALID_MESSAGES', 'messages 不能为空（[{role:"user"|"assistant", content:"..."}]）', 400);
  }
  const system = typeof body.system === 'string' ? body.system.trim().slice(0, 4000) : '';
  const temperature = clampNumber(body.temperature, 0, 2, 0.7);
  const maxTokens = Math.round(clampNumber(body.max_tokens, 100, 8000, 2000));
  const stream = body.stream !== false; // 默认流式

  const upstreamMessages: Array<{ role: string; content: string }> = [];
  if (system) upstreamMessages.push({ role: 'system', content: system });
  upstreamMessages.push(...messages);

  // ---- 4. 调用上游（带模型降级链）----
  const candidates = modelCandidates();
  let upstream: Response | null = null;
  let lastErrorText = '';
  let usedModel = candidates[0];

  for (const model of candidates) {
    let resp: Response;
    try {
      resp = await fetch(`${API_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify({
          model,
          messages: upstreamMessages,
          temperature,
          max_tokens: maxTokens,
          stream,
        }),
        signal: AbortSignal.timeout(90_000),
      });
    } catch (err) {
      lastErrorText = `fetch failed: ${err instanceof Error ? err.message : String(err)}`;
      break; // 网络层失败，换模型无意义
    }

    if (resp.ok) {
      upstream = resp;
      usedModel = model;
      break;
    }

    lastErrorText = await resp.text().catch(() => '');
    if (!isModelUnavailable(resp.status, lastErrorText)) break; // 非模型问题，不降级
    // 模型不可用 → 尝试降级链中的下一个
  }

  if (!upstream) {
    console.error('[App AI] 上游请求失败:', lastErrorText.slice(0, 300));
    void logAppAction(db, {
      appId: auth.appId,
      action: 'sw_ai_chat',
      ip,
      success: false,
      detail: `upstream_error model=${usedModel} stream=${stream}`,
    });
    return jsonError('AI_UPSTREAM_ERROR', 'AI 服务暂时不可用，请稍后重试', 502);
  }

  // ---- 5. 非流式：透传 JSON ----
  if (!stream) {
    let data: {
      model?: string;
      usage?: unknown;
      choices?: Array<{ message?: { content?: string } }>;
    };
    try {
      data = await upstream.json();
    } catch {
      return jsonError('AI_UPSTREAM_ERROR', '上游响应解析失败', 502);
    }
    const content = data.choices?.[0]?.message?.content ?? '';

    void logAppAction(db, {
      appId: auth.appId,
      action: 'sw_ai_chat',
      ip,
      success: true,
      detail: `msgs=${messages.length} stream=false model=${data.model || usedModel} usage=${JSON.stringify(data.usage ?? null).slice(0, 200)}`,
    });

    return NextResponse.json({
      success: true,
      data: { content, model: data.model || usedModel, usage: data.usage ?? null },
    });
  }

  // ---- 6. 流式：SSE 原样透传（顺手解析最后一个 usage 记审计）----
  const decoder = new TextDecoder();
  let usageStr = '';
  const appId = auth.appId;

  const bodyOut = upstream.body
    ? upstream.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, controller) {
            controller.enqueue(chunk);
            const text = decoder.decode(chunk, { stream: true });
            for (const line of text.split('\n')) {
              const s = line.trim();
              if (!s.startsWith('data:')) continue;
              const payload = s.slice(5).trim();
              if (!payload || payload === '[DONE]') continue;
              try {
                const j = JSON.parse(payload) as { usage?: unknown };
                if (j.usage) usageStr = JSON.stringify(j.usage).slice(0, 200);
              } catch {
                /* 半行/心跳，忽略 */
              }
            }
          },
          flush() {
            void logAppAction(db, {
              appId,
              action: 'sw_ai_chat',
              ip,
              success: true,
              detail: `msgs=${messages.length} stream=true model=${usedModel} usage=${usageStr || 'null'}`,
            });
          },
        })
      )
    : null;

  if (!bodyOut) {
    return jsonError('AI_UPSTREAM_ERROR', '上游无响应流', 502);
  }

  return new Response(bodyOut, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
