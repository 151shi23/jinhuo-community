import { NextRequest, NextResponse } from 'next/server';
import { searchCommands, searchEffects, searchItems, searchEntities, EFFECTS, COMMON_ITEMS, COMMON_ENTITIES } from '@/lib/mc-commands';

// SSE 事件格式
function sseEvent(event: string, data: Record<string, unknown>): string {
  return `data: ${JSON.stringify({ ...data, type: event })}\n\n`;
}

// 系统提示词
const SYSTEM_PROMPT = `你是一个专业的网易我的世界（基岩版）指令编写助手。

你的任务是帮助用户编写适用于网易我的世界基岩版的指令。你需要：

1. 理解用户的需求
2. 搜索相关的 Wiki 信息
3. 生成正确的基岩版指令

重要规则：
- 所有指令必须适用于基岩版（Bedrock Edition），不是 Java 版
- 使用基岩版的语法和特性
- 如果需求复杂，拆分成多个指令并解释每个指令的作用
- 使用选择器参数如 @a, @e, @p, @s, @r
- 支持基岩版特有的选择器参数如 hasitem, has_permission 等

输出格式：
1. 先简要解释实现思路
2. 然后列出所有需要的指令（用 commands 事件发送）
3. 最后解释每个指令的作用和使用方法

注意：
- 网易我的世界的基岩版指令以 / 开头
- 使用 JSON 格式发送指令列表
- 如果需求不明确，先询问用户更多细节
`;

// 搜索 Minecraft Wiki
async function searchMinecraftWiki(query: string, limit: number = 5): Promise<Array<{ title: string; snippet: string; extract: string; url: string }>> {
  try {
    const searchUrl = `https://zh.minecraft.wiki/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${limit}&format=json`;
    const searchRes = await fetch(searchUrl, {
      headers: { 'User-Agent': 'JinHuoCommunity-AI/1.0' },
    });
    if (!searchRes.ok) {
      return [];
    }
    const searchData = await searchRes.json();
    const results = searchData.query?.search || [];

    const enrichedResults: Array<{ title: string; snippet: string; extract: string; url: string }> = [];

    for (const r of results.slice(0, limit)) {
      try {
        const extractUrl = `https://zh.minecraft.wiki/api.php?action=query&titles=${encodeURIComponent(r.title)}&prop=extracts&exintro=true&explaintext=true&format=json`;
        const extractRes = await fetch(extractUrl, {
          headers: { 'User-Agent': 'JinHuoCommunity-AI/1.0' },
        });
        if (extractRes.ok) {
          const extractData = await extractRes.json();
          const pages = extractData.query?.pages || {};
          const page = Object.values(pages)[0] as { extract?: string } | undefined;
          enrichedResults.push({
            title: r.title,
            snippet: r.snippet.replace(/<[^>]*>/g, ''),
            extract: (page?.extract || '').slice(0, 500),
            url: `https://zh.minecraft.wiki/wiki/${encodeURIComponent(r.title)}`,
          });
        }
      } catch {
        // 忽略单个结果的错误
      }
    }

    return enrichedResults;
  } catch {
    return [];
  }
}

// 工具定义
const TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'search_wiki',
      description: '搜索中文 Minecraft Wiki 获取指令相关信息',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '搜索关键词，如 "give 指令"、"effect 指令"、"选择器参数"' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'search_commands',
      description: '搜索基岩版指令库',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '搜索关键词' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'search_effects',
      description: '搜索基岩版效果列表',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '搜索关键词，如 "力量"、"速度"' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'search_items',
      description: '搜索基岩版物品列表',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '搜索关键词，如 "钻石剑"、"弓"' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'search_entities',
      description: '搜索基岩版实体列表',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '搜索关键词，如 "僵尸"、"村民"' },
        },
        required: ['query'],
      },
    },
  },
];

// 执行工具
async function executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case 'search_wiki': {
      const query = String(args.query || '').trim();
      if (!query) return { success: false, error: '搜索关键词不能为空' };
      const results = await searchMinecraftWiki(query, 5);
      return { success: true, results };
    }
    case 'search_commands': {
      const query = String(args.query || '').trim();
      if (!query) return { success: false, error: '搜索关键词不能为空' };
      const results = searchCommands(query);
      return { success: true, results: results.slice(0, 10) };
    }
    case 'search_effects': {
      const query = String(args.query || '').trim();
      if (!query) return { success: false, error: '搜索关键词不能为空' };
      const results = searchEffects(query);
      return { success: true, results: results.slice(0, 10) };
    }
    case 'search_items': {
      const query = String(args.query || '').trim();
      if (!query) return { success: false, error: '搜索关键词不能为空' };
      const results = searchItems(query);
      return { success: true, results: results.slice(0, 10) };
    }
    case 'search_entities': {
      const query = String(args.query || '').trim();
      if (!query) return { success: false, error: '搜索关键词不能为空' };
      const results = searchEntities(query);
      return { success: true, results: results.slice(0, 10) };
    }
    default:
      return { success: false, error: `未知工具: ${name}` };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages, requirements } = body;

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: '无效的消息列表' }, { status: 400 });
    }

    // 构建对话历史
    const conversationHistory: Array<{ role: string; content: string }> = [
      { role: 'system', content: SYSTEM_PROMPT },
    ];

    // 添加用户需求
    if (requirements && Array.isArray(requirements) && requirements.length > 0) {
      const requirementsText = requirements.map((r: { id: string; text: string }, i: number) => `${i + 1}. ${r.text}`).join('\n');
      conversationHistory.push({
        role: 'user',
        content: `我的需求是：\n${requirementsText}\n\n请帮我编写实现这些需求的基岩版指令。`,
      });
    }

    // 添加历史消息
    for (const msg of messages) {
      if (msg.role === 'user' || msg.role === 'assistant') {
        conversationHistory.push({
          role: msg.role,
          content: msg.content,
        });
      }
    }

    // 创建 SSE 流
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, data: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(sseEvent(event, data)));
        };

        try {
          send('status', { message: '正在分析需求...' });

          // 调用 AI API
          const aiResponse = await fetch(`${process.env.AI_API_BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${process.env.AI_API_KEY}`,
            },
            body: JSON.stringify({
              model: process.env.AI_MODEL || 'agnes-2.0-flash',
              messages: conversationHistory,
              tools: TOOLS,
              tool_choice: 'auto',
              temperature: 0.7,
              max_tokens: 4000,
            }),
          });

          if (!aiResponse.ok) {
            send('error', { message: `AI API 错误: ${aiResponse.status}` });
            controller.close();
            return;
          }

          const aiData = await aiResponse.json();
          const assistantMessage = aiData.choices?.[0]?.message;

          if (!assistantMessage) {
            send('error', { message: 'AI 未返回有效响应' });
            controller.close();
            return;
          }

          // 处理工具调用
          let currentMessages: Array<{ role: string; content: string; tool_call_id?: string }> = [...conversationHistory];
          let toolCallCount = 0;
          const MAX_TOOL_CALLS = 10;

          while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0 && toolCallCount < MAX_TOOL_CALLS) {
            // 添加助手消息
            currentMessages.push({
              role: 'assistant',
              content: assistantMessage.content || '',
            });

            // 执行工具调用
            for (const toolCall of assistantMessage.tool_calls) {
              const toolName = toolCall.function.name;
              let toolArgs: Record<string, unknown> = {};
              try {
                toolArgs = JSON.parse(toolCall.function.arguments || '{}');
              } catch {
                toolArgs = {};
              }

              send('tool_start', { name: toolName, args: toolArgs });

              const result = await executeTool(toolName, toolArgs);

              send('tool_end', { name: toolName, result });

              currentMessages.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                content: JSON.stringify(result),
              });

              toolCallCount++;
            }

            // 继续对话
            send('status', { message: '正在生成指令...' });

            const continueResponse = await fetch(`${process.env.AI_API_BASE_URL}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.AI_API_KEY}`,
              },
              body: JSON.stringify({
                model: process.env.AI_MODEL || 'agnes-2.0-flash',
                messages: currentMessages,
                tools: TOOLS,
                tool_choice: 'auto',
                temperature: 0.7,
                max_tokens: 4000,
              }),
            });

            if (!continueResponse.ok) {
              break;
            }

            const continueData = await continueResponse.json();
            const continueMessage = continueData.choices?.[0]?.message;

            if (!continueMessage) {
              break;
            }

            // 更新 assistantMessage 以继续循环
            Object.assign(assistantMessage, continueMessage);
          }

          // 发送最终内容
          if (assistantMessage.content) {
            // 尝试从内容中提取指令
            const commandsMatch = assistantMessage.content.match(/```(?:mcfunction|bash|sh)?\n([\s\S]*?)```/g);
            if (commandsMatch) {
              const commands = commandsMatch
                .map((block: string) => block.replace(/```(?:mcfunction|bash|sh)?\n?/g, '').replace(/```/g, '').trim())
                .filter((cmd: string) => cmd.startsWith('/'))
                .map((cmd: string) => cmd.split('\n')[0].trim());
              
              if (commands.length > 0) {
                send('commands', { commands });
              }
            }

            send('content', { content: assistantMessage.content });
          }

          send('done', {});
          controller.close();
        } catch (error) {
          console.error('MC Commands API error:', error);
          send('error', { message: error instanceof Error ? error.message : '未知错误' });
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('MC Commands API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
