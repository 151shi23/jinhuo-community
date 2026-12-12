/**
 * AEGIS 反作弊系统 - 行为上报 API
 * 用于记录用户行为日志
 * 增强安全：身份验证 + 频率限制 + 异常检测
 */

import { NextRequest, NextResponse } from 'next/server';
import { 
  logUserBehavior, 
  getOrCreateRiskProfile,
  validateUserFromRequest,
  checkRateLimit,
  createRiskEvent
} from '@/app/api/lib/aegis-engine';
import { ensureAegisTables } from '@/app/api/lib/aegis-schema';

// 初始化标记
let tablesInitialized = false;

export async function POST(request: NextRequest) {
  try {
    // 确保表已创建（只执行一次）
    if (!tablesInitialized) {
      await ensureAegisTables();
      tablesInitialized = true;
    }
    
    // 1. 身份验证
    const authenticatedUserId = validateUserFromRequest(request);
    
    const body = await request.json();
    const {
      userId,
      actionType,
      actionDetail,
      deviceFingerprint,
      isSuspicious,
      riskFactors
    } = body;

    if (!userId || !actionType) {
      return NextResponse.json({
        success: false,
        error: '缺少必要参数'
      }, { status: 400 });
    }

    // 2. 安全检查：只能上报自己的行为
    if (authenticatedUserId && authenticatedUserId !== userId) {
      return NextResponse.json({
        success: false,
        error: '无权上报其他用户的行为'
      }, { status: 403 });
    }

    // 3. 频率限制检查（按用户ID限制，每分钟100次）
    const rateLimit = await checkRateLimit(`behavior:${userId}`, 100, 1);
    if (!rateLimit.allowed) {
      return NextResponse.json({
        success: false,
        error: '上报过于频繁',
        retryAfter: rateLimit.resetIn
      }, { status: 429 });
    }

    // 4. 验证actionType是否合法（防止注入）
    const allowedActionTypes = [
      'login', 'logout', 'register', 
      'post_create', 'post_delete', 'post_edit',
      'comment_create', 'comment_delete',
      'like', 'unlike',
      'tip_send', 'tip_receive',
      'profile_update', 'avatar_upload',
      'operation_check', 'operation_blocked',
      'page_view', 'search'
    ];

    if (!allowedActionTypes.includes(actionType)) {
      // 记录可疑行为
      await createRiskEvent(
        userId,
        'suspicious_action',
        'warning',
        '尝试上报非法行为类型',
        { description: `非法actionType: ${actionType}` }
      );
      
      return NextResponse.json({
        success: false,
        error: '无效的行为类型'
      }, { status: 400 });
    }

    // 确保用户有风险档案
    await getOrCreateRiskProfile(userId);

    // 获取请求信息
    const ipAddress = request.headers.get('x-forwarded-for') ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    // 记录行为
    await logUserBehavior(userId, actionType, {
      actionDetail,
      deviceFingerprint,
      ipAddress: String(ipAddress).split(',')[0].trim(),
      userAgent,
      isSuspicious: isSuspicious || false,
      riskFactors
    });

    return NextResponse.json({
      success: true,
      message: '行为记录成功',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('行为上报失败:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '行为上报失败',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
