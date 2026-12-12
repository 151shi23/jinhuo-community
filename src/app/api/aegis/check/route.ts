import { NextRequest, NextResponse } from 'next/server';
import { getMyRestrictions } from '@/lib/aegis/punish';
import { AEGIS_FEATURE_KEYS, AegisFeatureKey } from '@/lib/aegis/feature-registry';

export const dynamic = 'force-dynamic';

/**
 * AEGIS v2 兼容端点：批量查询当前用户全站功能限制状态
 * 响应结构与 v1 保持一致：{ success, isLoggedIn, restrictions: Record<featureKey, RestrictionInfo> }
 * v2 扩展：覆盖全部 20 项功能注册表键
 */
export async function GET(request: NextRequest) {
  try {
    // 用户提取：优先 Authorization Bearer（JWT.userId），回退 cookie user JSON（v1 兼容）
    let userId: number | null = null;
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const { JWT } = await import('@/lib/security');
        const payload = await JWT.verify(authHeader.slice(7));
        userId = Number(payload?.userId) || null;
      } catch {
        userId = null;
      }
    }
    if (!userId) {
      const cookieHeader = request.headers.get('cookie') || '';
      const userCookie = cookieHeader
        .split(';')
        .find((c) => c.trim().startsWith('user='));
      if (userCookie) {
        try {
          const parsed = JSON.parse(decodeURIComponent(userCookie.slice(5)));
          if (parsed?.id) userId = Number(parsed.id);
        } catch {
          userId = null;
        }
      }
    }

    if (!userId || !Number.isInteger(userId) || userId <= 0) {
      const empty: Record<string, unknown> = {};
      for (const key of AEGIS_FEATURE_KEYS) {
        empty[key] = { allowed: true };
      }
      return NextResponse.json({
        success: true,
        isLoggedIn: false,
        restrictions: empty,
      });
    }

    // v2 引擎：惰性过期 + 批量查询
    const raw = await getMyRestrictions(userId);

    const restrictions: Record<string, unknown> = {};
    for (const key of AEGIS_FEATURE_KEYS) {
      const info = raw[key];
      if (info && info.isRestricted) {
        restrictions[key] = {
          isRestricted: true,
          allowed: false,
          reason: info.reason,
          riskLevel: info.riskLevel,
          source: info.source,
          remainingTime: info.remainingTime,
          expiresAt: info.expiresAt,
        };
      } else {
        restrictions[key] = { isRestricted: false, allowed: true };
      }
    }

    return NextResponse.json({
      success: true,
      isLoggedIn: true,
      restrictions,
    });
  } catch (error) {
    console.error('AEGIS check 查询失败:', error);
    return NextResponse.json(
      { success: false, error: '查询失败' },
      { status: 500 }
    );
  }
}

// 供类型引用（避免 AegisFeatureKey 未使用告警）
export type { AegisFeatureKey };
