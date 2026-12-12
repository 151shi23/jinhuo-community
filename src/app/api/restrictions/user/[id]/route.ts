/**
 * 获取用户所有限制 API
 * GET /api/restrictions/user/[id]
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getUserRestrictions, FEATURE_NAMES, formatRemainingTime } from '@/lib/aegis-restrictions';
import { type FeatureType } from '@/lib/aegis-schema';

// 管理员邮箱白名单
const ADMIN_EMAILS = new Set(['techsupport@example.com']);

// 从请求中提取用户信息
function extractUserFromRequest(request: NextRequest): { userId?: number; email?: string } {
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const userMatch = cookieHeader.match(/user=([^;]+)/);
    if (userMatch) {
      try {
        const user = JSON.parse(decodeURIComponent(userMatch[1]));
        return { userId: user.id, email: user.email };
      } catch {}
    }
  }
  return {};
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: operatorId, email: operatorEmail } = extractUserFromRequest(request);
    const { id } = await params;
    const targetUserId = Number(id);

    // 权限检查：只能查看自己的限制，或管理员可查看所有人
    const isAdmin = operatorEmail ? ADMIN_EMAILS.has(operatorEmail) : false;
    if (!isAdmin && operatorId !== targetUserId) {
      return NextResponse.json(
        { error: '无权限查看他人的限制' },
        { status: 403 }
      );
    }

    const result = await getUserRestrictions(targetUserId);

    // 格式化输出
    const formattedRestrictions = result.restrictions.map(r => ({
      featureType: r.featureType,
      featureName: FEATURE_NAMES[r.featureType as FeatureType],
      reason: r.reason,
      riskLevel: r.riskLevel,
      restrictedAt: r.restrictedAt,
      expiresAt: r.expiresAt,
      remainingTime: r.remainingTime,
      remainingTimeFormatted: formatRemainingTime(r.remainingTime),
      isPermanent: r.expiresAt === null,
    }));

    return NextResponse.json({
      success: true,
      userId: targetUserId,
      restrictions: formattedRestrictions,
      totalRestrictions: formattedRestrictions.length,
    });
  } catch (error) {
    console.error('[API] 获取用户限制失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
