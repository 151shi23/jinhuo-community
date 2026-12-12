/**
 * AEGIS 高级功能API
 * Advanced Features API
 * 
 * 端点：
 * - POST /api/aegis/advanced/analyze - 综合分析
 * - POST /api/aegis/advanced/content - AI内容检测
 * - POST /api/aegis/advanced/gang - 团伙识别
 * - POST /api/aegis/advanced/waterarmy - 水军识别
 * - GET /api/aegis/advanced/statistics - 获取统计
 * - POST /api/aegis/advanced/batch-scan - 批量扫描
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  aegisAdvancedEngine,
  comprehensiveAnalysis,
  quickCheck,
  analyzeContent,
  detectGang,
  detectWaterArmy,
  evaluateCountermeasure
} from '../../lib/aegis-advanced';
import { ensureAegisTables } from '../../lib/aegis-schema';

// 初始化标记
let tablesInitialized = false;

// 确保表已初始化
async function ensureTablesReady() {
  if (!tablesInitialized) {
    await ensureAegisTables();
    tablesInitialized = true;
  }
}

// ==================== 路由处理 ====================

export async function GET(request: NextRequest) {
  await ensureTablesReady();
  
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || 'statistics';

  try {
    switch (action) {
      case 'statistics':
        return await handleStatistics();
      
      case 'health':
        return await handleHealth();
      
      default:
        return NextResponse.json({
          success: false,
          error: '未知操作'
        }, { status: 400 });
    }
  } catch (error) {
    console.error('[AEGIS Advanced API] Error:', error);
    return NextResponse.json({
      success: false,
      error: '服务器内部错误'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  await ensureTablesReady();
  
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || 'analyze';

  try {
    const body = await request.json();

    switch (action) {
      case 'analyze':
        return await handleComprehensiveAnalyze(body);
      
      case 'content':
        return await handleContentAnalysis(body);
      
      case 'gang':
        return await handleGangDetection(body);
      
      case 'waterarmy':
        return await handleWaterArmyDetection(body);
      
      case 'countermeasure':
        return await handleCountermeasure(body);
      
      case 'batch-scan':
        return await handleBatchScan(body);
      
      case 'quick-check':
        return await handleQuickCheck(body);
      
      default:
        return NextResponse.json({
          success: false,
          error: '未知操作'
        }, { status: 400 });
    }
  } catch (error) {
    console.error('[AEGIS Advanced API] Error:', error);
    return NextResponse.json({
      success: false,
      error: '服务器内部错误'
    }, { status: 500 });
  }
}

// ==================== 处理函数 ====================

/**
 * 获取统计数据
 */
async function handleStatistics() {
  const stats = await aegisAdvancedEngine.getStatistics();
  
  return NextResponse.json({
    success: true,
    data: stats
  });
}

/**
 * 健康检查
 */
async function handleHealth() {
  return NextResponse.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      features: {
        aiContent: 'enabled',
        gangDetection: 'enabled',
        waterArmyDetection: 'enabled',
        countermeasure: 'enabled'
      }
    }
  });
}

/**
 * 综合分析
 */
async function handleComprehensiveAnalyze(body: {
  userId: number;
  ipAddress: string;
  content?: string;
  targetUserId?: number;
  action?: string;
  options?: {
    enableAIContent?: boolean;
    enableGangDetection?: boolean;
    enableWaterArmyDetection?: boolean;
    enableCountermeasure?: boolean;
    strictMode?: boolean;
  };
}) {
  if (!body.userId || !body.ipAddress) {
    return NextResponse.json({
      success: false,
      error: '缺少必要参数'
    }, { status: 400 });
  }

  const result = await comprehensiveAnalysis(
    body.userId,
    body.ipAddress,
    {
      enableAIContent: body.options?.enableAIContent ?? true,
      enableGangDetection: body.options?.enableGangDetection ?? true,
      enableWaterArmyDetection: body.options?.enableWaterArmyDetection ?? true,
      enableCountermeasure: body.options?.enableCountermeasure ?? true,
      strictMode: body.options?.strictMode ?? false,
      content: body.content,
      targetUserId: body.targetUserId,
      action: body.action as any
    }
  );

  return NextResponse.json({
    success: true,
    data: result
  });
}

/**
 * AI内容分析
 */
async function handleContentAnalysis(body: {
  userId: number;
  content: string;
  options?: {
    checkAI?: boolean;
    checkSpam?: boolean;
    checkPlagiarism?: boolean;
    strictMode?: boolean;
  };
}) {
  if (!body.userId || !body.content) {
    return NextResponse.json({
      success: false,
      error: '缺少必要参数'
    }, { status: 400 });
  }

  const result = await analyzeContent(body.content, body.userId, body.options);

  return NextResponse.json({
    success: true,
    data: result
  });
}

/**
 * 团伙识别
 */
async function handleGangDetection(body: {
  userId: number;
  action?: 'like' | 'comment' | 'follow' | 'message' | 'reward';
  targetUserId?: number;
}) {
  if (!body.userId) {
    return NextResponse.json({
      success: false,
      error: '缺少用户ID'
    }, { status: 400 });
  }

  const result = await detectGang(body.userId, body.action, body.targetUserId);

  return NextResponse.json({
    success: true,
    data: result
  });
}

/**
 * 水军识别
 */
async function handleWaterArmyDetection(body: {
  userId: number;
}) {
  if (!body.userId) {
    return NextResponse.json({
      success: false,
      error: '缺少用户ID'
    }, { status: 400 });
  }

  const result = await detectWaterArmy(body.userId);

  return NextResponse.json({
    success: true,
    data: result
  });
}

/**
 * 对抗措施评估
 */
async function handleCountermeasure(body: {
  userId: number;
  riskScore: number;
  path: string;
  method: string;
  ip: string;
  userAgent?: string;
  headers?: Record<string, string>;
  body?: string;
}) {
  if (!body.userId) {
    return NextResponse.json({
      success: false,
      error: '缺少用户ID'
    }, { status: 400 });
  }

  const result = await evaluateCountermeasure(
    body.userId,
    body.riskScore || 0,
    {
      path: body.path || '/',
      method: body.method || 'GET',
      ip: body.ip || '',
      userAgent: body.userAgent || '',
      headers: body.headers || {}
    }
  );

  return NextResponse.json({
    success: true,
    data: result
  });
}

/**
 * 批量扫描
 */
async function handleBatchScan(body: {
  scanGangs?: boolean;
  scanWaterArmy?: boolean;
  limit?: number;
}) {
  const result = await aegisAdvancedEngine.batchScan({
    scanGangs: body.scanGangs ?? true,
    scanWaterArmy: body.scanWaterArmy ?? true,
    limit: body.limit || 100
  });

  return NextResponse.json({
    success: true,
    data: result
  });
}

/**
 * 快速检查
 */
async function handleQuickCheck(body: {
  userId: number;
  action: string;
  content?: string;
}) {
  if (!body.userId) {
    return NextResponse.json({
      success: false,
      error: '缺少用户ID'
    }, { status: 400 });
  }

  const result = await quickCheck(body.userId, body.action, body.content);

  return NextResponse.json({
    success: true,
    data: result
  });
}
