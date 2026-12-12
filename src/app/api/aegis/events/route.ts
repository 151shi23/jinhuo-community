/**
 * AEGIS 反作弊系统 - 风险事件 API
 * 用于获取用户的风险事件列表
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { getOrCreateRiskProfile } from '@/app/api/lib/aegis-engine';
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
    
    const { searchParams } = new URL(request.url);
    const userId = parseInt(searchParams.get('userId') || '0');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    const eventLevel = searchParams.get('eventLevel') || undefined;

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }

    // 确保用户有风险档案
    await getOrCreateRiskProfile(userId);

    const db = await getDb();

    // 构建查询
    let query = `
      SELECT * FROM aegis_risk_events 
      WHERE user_id = ${userId}
    `;
    
    if (eventLevel) {
      query += ` AND event_level = '${eventLevel}'`;
    }
    
    query += ` ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`;

    const result = await db.execute(query);

    // 获取总数
    let countQuery = `
      SELECT COUNT(*) as total FROM aegis_risk_events 
      WHERE user_id = ${userId}
    `;
    
    if (eventLevel) {
      countQuery += ` AND event_level = '${eventLevel}'`;
    }

    const countResult = await db.execute(countQuery);
    const total = parseInt(String(countResult.rows[0]?.total || '0'));

    // 格式化事件
    const events = result.rows.map((row: any) => {
      let evidence = null;
      try {
        if (row.evidence) {
          evidence = typeof row.evidence === 'string' ? JSON.parse(row.evidence) : row.evidence;
        }
      } catch (e) {
        // JSON解析失败，保持null
        evidence = null;
      }
      
      return {
        id: row.id,
        eventType: row.event_type,
        eventLevel: row.event_level,
        eventSource: row.event_source,
        title: row.title,
        description: row.description,
        evidence,
        relatedType: row.related_type,
        relatedId: row.related_id,
        scoreImpact: row.score_impact,
        status: row.status,
        createdAt: row.created_at
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        events,
        total,
        limit,
        offset
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('获取风险事件失败:', error);
    
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取风险事件失败',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
