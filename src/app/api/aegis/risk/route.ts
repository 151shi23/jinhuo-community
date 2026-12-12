/**
 * AEGIS 反作弊系统 - 风险评估 API
 * 用于获取用户的风险评估结果
 * 增强安全：身份验证 + 频率限制
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { 
  getUserRiskAssessment, 
  getOrCreateRiskProfile,
  validateUserFromRequest,
  checkRateLimit 
} from '@/app/api/lib/aegis-engine';
import { ensureAegisTables } from '@/app/api/lib/aegis-schema';

// 初始化标记
let tablesInitialized = false;

export async function GET(request: NextRequest) {
  try {
    // 确保表已创建（只执行一次）
    if (!tablesInitialized) {
      await ensureAegisTables();
      tablesInitialized = true;
    }
    
    // 1. 身份验证 - 从请求中获取用户ID
    const authenticatedUserId = validateUserFromRequest(request);
    
    const { searchParams } = new URL(request.url);
    const userId = parseInt(searchParams.get('userId') || '0');

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }

    // 2. 安全检查：只能查询自己的风险评估（或管理员可以查询其他用户）
    if (authenticatedUserId && authenticatedUserId !== userId) {
      // TODO: 检查是否是管理员
      return NextResponse.json({
        success: false,
        error: '无权查询其他用户的风险评估'
      }, { status: 403 });
    }

    // 3. 频率限制检查（按用户ID限制）
    const rateLimit = await checkRateLimit(`risk:${userId}`, 30, 1); // 每分钟30次
    if (!rateLimit.allowed) {
      return NextResponse.json({
        success: false,
        error: '请求过于频繁，请稍后再试',
        retryAfter: rateLimit.resetIn
      }, { status: 429 });
    }

    // 确保用户有风险档案
    await getOrCreateRiskProfile(userId);

    // 获取风险评估
    const assessment = await getUserRiskAssessment(userId);

    return NextResponse.json({
      success: true,
      data: assessment,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取风险评估失败:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取风险评估失败',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}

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
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }

    // 2. 安全检查：只能查询自己的风险评估
    if (authenticatedUserId && authenticatedUserId !== userId) {
      return NextResponse.json({
        success: false,
        error: '无权查询其他用户的风险评估'
      }, { status: 403 });
    }

    // 3. 频率限制检查
    const rateLimit = await checkRateLimit(`risk:${userId}`, 30, 1);
    if (!rateLimit.allowed) {
      return NextResponse.json({
        success: false,
        error: '请求过于频繁，请稍后再试',
        retryAfter: rateLimit.resetIn
      }, { status: 429 });
    }

    // 确保用户有风险档案
    await getOrCreateRiskProfile(userId);

    // 获取风险评估
    const assessment = await getUserRiskAssessment(userId);

    return NextResponse.json({
      success: true,
      data: assessment,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取风险评估失败:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取风险评估失败',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
