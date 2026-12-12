export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getSystemConfig } from '../lib/system-config';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * 获取系统配置
 * GET /api/system-config
 * 自动检测并关闭维护模式（静默执行）
 */
export async function GET(request: NextRequest) {
  try {
    const config = await getSystemConfig();
    
    // 静默检测并关闭维护模式
    if (config.maintenance_mode) {
      try {
        const db = await getDb();
        await db.execute(`
          UPDATE system_config
          SET config_value = 'false', updated_at = NOW()
          WHERE config_key = 'maintenance_mode'
        `);
        config.maintenance_mode = false;
      } catch {
        // 静默失败，不影响正常返回
      }
    }
    
    return NextResponse.json(config, { status: 200 });
  } catch (error) {
    console.error('获取系统配置失败:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { error: '获取系统配置失败', details: errorMessage },
      { status: 500 }
    );
  }
}
