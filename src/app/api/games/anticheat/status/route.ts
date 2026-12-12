/**
 * 客户端反作弊扩展状态查询（预留空壳）- GET /api/games/anticheat/status
 *
 * 【预留说明】本期仅提供版本探测入口，不采集任何客户端数据、不返回任何个体判定：
 * 客户端反作弊 SDK（未来版本）将在启动时调用本接口协商检测规则版本与上报端点，
 * 服务端后续可在此下发 { rulesVersion, endpoints, features }，客户端据此决定启用哪些
 * 本地探针（仅采集上报、不弹窗、不制裁、不打断游戏——与第 5 期裁判原则一致）。
 * 现阶段返回固定空壳结构，避免客户端 SDK 出现 404 分支。
 */
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { isShadowMode } from '@/lib/games/config';

const RULES_VERSION = 'ac-2026w38-1'; // 裁判规则版本（referee.ts 变更时同步递增）

export async function GET() {
  // shadowMode 实时读取 game_config（影子开关切换后立即反映到状态入口）
  const shadowMode = await isShadowMode();
  return NextResponse.json({
    success: true,
    data: {
      rulesVersion: RULES_VERSION,
      // 预留字段：后续版本填充
      clientSdk: null as null | { version: string; endpoints: Record<string, string> },
      features: {
        sessionReport: true,   // 会话凭证上报（已上线）
        shadowMode,            // 先标记后惩罚（开关实时生效）
        clientProbes: false,   // 客户端探针采集（未启用，预留）
      },
    },
  });
}
