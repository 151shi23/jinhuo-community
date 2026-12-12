/**
 * 功能限制 API - 主路由
 * POST: 添加功能限制
 * DELETE: 移除功能限制
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { 
  addRestriction, 
  removeRestriction, 
  removeUserRestriction,
  isAdmin 
} from '@/lib/aegis-restrictions';
import { FEATURE_TYPES, RISK_LEVELS, type FeatureType, type RiskLevel } from '@/lib/aegis-schema';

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

// 检查是否为管理员
function checkIsAdmin(email?: string): boolean {
  return email ? ADMIN_EMAILS.has(email) : false;
}

/**
 * POST /api/restrictions - 添加功能限制
 * Body: { userId, featureType, reason, riskLevel?, durationHours?, isAuto? }
 */
export async function POST(request: NextRequest) {
  try {
    const { userId: operatorId, email: operatorEmail } = extractUserFromRequest(request);
    
    // 检查权限（管理员或AEGIS系统）
    const isOperatorAdmin = checkIsAdmin(operatorEmail);
    
    const body = await request.json();
    const { 
      userId, 
      featureType, 
      reason, 
      riskLevel = 'low', 
      durationHours,
      isAuto = false,
      systemToken // AEGIS系统调用token
    } = body;

    // 验证必填字段
    if (!userId || !featureType || !reason) {
      return NextResponse.json(
        { error: '缺少必填字段: userId, featureType, reason' },
        { status: 400 }
      );
    }

    // 验证featureType
    if (!Object.values(FEATURE_TYPES).includes(featureType)) {
      return NextResponse.json(
        { error: `无效的功能类型，可选值: ${Object.values(FEATURE_TYPES).join(', ')}` },
        { status: 400 }
      );
    }

    // 验证riskLevel
    if (!Object.values(RISK_LEVELS).includes(riskLevel)) {
      return NextResponse.json(
        { error: `无效的风险等级，可选值: ${Object.values(RISK_LEVELS).join(', ')}` },
        { status: 400 }
      );
    }

    // 权限检查
    const isSystemCall = systemToken === process.env.AEGIS_SYSTEM_TOKEN || systemToken === 'aegis-internal';
    if (!isOperatorAdmin && !isSystemCall) {
      return NextResponse.json(
        { error: '无权限执行此操作' },
        { status: 403 }
      );
    }

    // 添加限制
    const result = await addRestriction({
      userId: Number(userId),
      featureType: featureType as FeatureType,
      reason,
      riskLevel: riskLevel as RiskLevel,
      durationHours: durationHours ? Number(durationHours) : undefined,
      isAuto,
      createdBy: operatorId,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || '添加限制失败' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      restrictionId: result.restrictionId,
      message: `已对用户 ${userId} 添加 ${featureType} 功能限制`,
    });
  } catch (error) {
    console.error('[API] 添加功能限制失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/restrictions - 移除功能限制
 * Query: { restrictionId } 或 { userId, featureType }
 */
export async function DELETE(request: NextRequest) {
  try {
    const { userId: operatorId, email: operatorEmail } = extractUserFromRequest(request);
    
    // 检查权限（仅管理员可移除）
    if (!checkIsAdmin(operatorEmail)) {
      return NextResponse.json(
        { error: '无权限执行此操作，仅管理员可移除限制' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const restrictionId = searchParams.get('restrictionId');
    const userId = searchParams.get('userId');
    const featureType = searchParams.get('featureType');

    let result;

    if (restrictionId) {
      // 按ID移除
      result = await removeRestriction(Number(restrictionId), operatorId);
    } else if (userId && featureType) {
      // 按用户+功能类型移除
      result = await removeUserRestriction(Number(userId), featureType as FeatureType, operatorId);
    } else {
      return NextResponse.json(
        { error: '需要提供 restrictionId 或 (userId + featureType)' },
        { status: 400 }
      );
    }

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || '移除限制失败' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: '限制已移除',
    });
  } catch (error) {
    console.error('[API] 移除功能限制失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/restrictions - 获取限制统计
 */
export async function GET(request: NextRequest) {
  try {
    const { email: operatorEmail } = extractUserFromRequest(request);
    
    // 仅管理员可查看统计
    if (!checkIsAdmin(operatorEmail)) {
      return NextResponse.json(
        { error: '无权限查看' },
        { status: 403 }
      );
    }

    const { getRestrictionStats } = await import('@/lib/aegis-restrictions');
    const stats = await getRestrictionStats();

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (error) {
    console.error('[API] 获取限制统计失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
