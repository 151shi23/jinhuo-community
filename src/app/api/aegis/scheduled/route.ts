/**
 * AEGIS 全自动系统定时任务API
 * 处理误报检测、白名单学习、模型优化等定时任务
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { 
  aegisMonitor, 
  runScheduledTasks 
} from '@/app/api/lib/aegis-auto-monitor';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 内部API密钥验证（用于定时任务调用）
function validateInternalRequest(request: NextRequest): boolean {
  const authHeader = request.headers.get('Authorization');
  const internalKey = process.env.AEGIS_INTERNAL_KEY || 'aegis-scheduled-task-key';
  
  // 方法1: 检查内部API密钥
  if (authHeader === `Bearer ${internalKey}`) {
    return true;
  }
  
  // 方法2: 检查管理员身份（手动触发）
  // 从Cookie中获取用户信息
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const userMatch = cookieHeader.match(/user=([^;]+)/);
    if (userMatch) {
      try {
        const user = JSON.parse(decodeURIComponent(userMatch[1]));
        if (ADMIN_EMAILS.includes(user.email)) {
          return true;
        }
      } catch {
        // 解析失败
      }
    }
  }
  
  return false;
}

/**
 * GET: 获取系统状态和准确率统计
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    // 公开的统计信息（不需要验证）
    if (action === 'stats') {
      const stats = await aegisMonitor.getAccuracyStats();
      return NextResponse.json({
        success: true,
        data: {
          accuracy: stats.overallAccuracy,
          falsePositiveRate: stats.falsePositiveRate,
          truePositiveRate: stats.truePositiveRate,
          autoDecisions: stats.autoDecisionsCount,
          appeals: stats.appealsCount,
          approvedAppeals: stats.approvedAppealsCount,
          timestamp: new Date().toISOString()
        }
      });
    }

    // 需要验证的操作
    if (!validateInternalRequest(request)) {
      return NextResponse.json(
        { success: false, error: '未授权访问' },
        { status: 401 }
      );
    }

    switch (action) {
      case 'fp-detect':
        // 误报检测
        const fpResult = await aegisMonitor.runFalsePositiveDetection();
        return NextResponse.json({
          success: true,
          data: fpResult
        });

      case 'whitelist-learn':
        // 白名单学习
        const wlResult = await aegisMonitor.runWhitelistLearning();
        return NextResponse.json({
          success: true,
          data: wlResult
        });

      case 'model-optimize':
        // 模型优化
        const moResult = await aegisMonitor.runModelOptimization();
        return NextResponse.json({
          success: true,
          data: moResult
        });

      case 'all':
        // 运行所有定时任务
        const allResult = await runScheduledTasks();
        return NextResponse.json({
          success: true,
          data: allResult
        });

      default:
        return NextResponse.json({
          success: false,
          error: '未知操作'
        }, { status: 400 });
    }
  } catch (error) {
    console.error('AEGIS定时任务执行失败:', error);
    return NextResponse.json(
      { success: false, error: '执行失败' },
      { status: 500 }
    );
  }
}

/**
 * POST: 手动触发定时任务
 */
export async function POST(request: NextRequest) {
  try {
    if (!validateInternalRequest(request)) {
      return NextResponse.json(
        { success: false, error: '未授权访问' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { task } = body;

    let result: any;

    switch (task) {
      case 'fp-detect':
        result = await aegisMonitor.runFalsePositiveDetection();
        break;

      case 'whitelist-learn':
        result = await aegisMonitor.runWhitelistLearning();
        break;

      case 'model-optimize':
        result = await aegisMonitor.runModelOptimization();
        break;

      case 'all':
        result = await runScheduledTasks();
        break;

      default:
        return NextResponse.json({
          success: false,
          error: '未知任务类型'
        }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result,
      executedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('AEGIS定时任务执行失败:', error);
    return NextResponse.json(
      { success: false, error: '执行失败' },
      { status: 500 }
    );
  }
}
