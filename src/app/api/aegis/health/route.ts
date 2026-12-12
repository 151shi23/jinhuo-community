/**
 * AEGIS 系统健康检查API
 * 验证所有数据库表是否正确创建
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { checkAegisTablesHealth, ensureAegisTables } from '@/app/api/lib/aegis-schema';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 验证管理员身份
function validateAdmin(request: NextRequest): boolean {
  const cookieHeader = request.headers.get('cookie');
  if (cookieHeader) {
    const userMatch = cookieHeader.match(/user=([^;]+)/);
    if (userMatch) {
      try {
        const user = JSON.parse(decodeURIComponent(userMatch[1]));
        return ADMIN_EMAILS.includes(user.email);
      } catch {
        return false;
      }
    }
  }
  return false;
}

/**
 * GET: 获取AEGIS系统健康状态
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'tables':
        // 检查所有表状态
        const tablesHealth = await checkAegisTablesHealth();
        return NextResponse.json({
          success: true,
          data: {
            tables: tablesHealth,
            totalTables: tablesHealth.length,
            existingTables: tablesHealth.filter(t => t.exists).length,
            timestamp: new Date().toISOString()
          }
        });

      case 'init':
        // 手动初始化所有表（需要管理员权限）
        if (!validateAdmin(request)) {
          return NextResponse.json(
            { success: false, error: '需要管理员权限' },
            { status: 403 }
          );
        }
        
        await ensureAegisTables();
        const afterInit = await checkAegisTablesHealth();
        return NextResponse.json({
          success: true,
          message: 'AEGIS数据库表初始化完成',
          data: {
            tables: afterInit,
            allTablesExist: afterInit.every(t => t.exists)
          }
        });

      case 'status':
      default:
        // 返回系统状态概览
        const health = await checkAegisTablesHealth();
        const allTablesExist = health.every(t => t.exists);
        
        return NextResponse.json({
          success: true,
          data: {
            status: allTablesExist ? 'healthy' : 'degraded',
            message: allTablesExist 
              ? 'AEGIS系统运行正常，所有数据表已就绪'
              : '部分数据表缺失，请初始化数据库',
            tablesCount: health.length,
            existingTables: health.filter(t => t.exists).length,
            missingTables: health.filter(t => !t.exists).map(t => t.table),
            timestamp: new Date().toISOString()
          }
        });
    }
  } catch (error) {
    console.error('AEGIS健康检查失败:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: '健康检查失败',
        details: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
}

/**
 * POST: 手动初始化表（管理员操作）
 */
export async function POST(request: NextRequest) {
  if (!validateAdmin(request)) {
    return NextResponse.json(
      { success: false, error: '需要管理员权限' },
      { status: 403 }
    );
  }

  try {
    await ensureAegisTables();
    const health = await checkAegisTablesHealth();
    
    return NextResponse.json({
      success: true,
      message: 'AEGIS数据库表初始化完成',
      data: {
        tables: health,
        allTablesExist: health.every(t => t.exists),
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('AEGIS表初始化失败:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: '初始化失败',
        details: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
}
