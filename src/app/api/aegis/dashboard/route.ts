/**
 * AEGIS 智能安全系统仪表盘API
 * 整合功能限制、风险评估、学习数据展示
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { aegis } from '@/lib/aegis';
import { getRestrictionStats, getUserRestrictions, FEATURE_NAMES } from '@/lib/aegis-restrictions';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 验证管理员权限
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

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  try {
    await aegis.initialize();

    switch (action) {
      case 'restrictions':
        return getRestrictions();
      case 'learning':
        return getLearningData();
      case 'patterns':
        return getPatterns();
      case 'user':
        const userId = searchParams.get('userId');
        if (userId) return getUserRestrictionsAPI(Number(userId));
        return NextResponse.json({ error: '缺少userId参数' }, { status: 400 });
      default:
        return getStatus();
    }
  } catch (error) {
    console.error('[AEGIS] Dashboard API error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!validateAdmin(request)) {
    return NextResponse.json({ success: false, error: '需要管理员权限' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { action, userId, featureType, reason, riskLevel, durationHours, restrictionId } = body;

    await aegis.initialize();

    switch (action) {
      case 'add_restriction':
        if (!userId || !featureType || !reason) {
          return NextResponse.json({ error: '缺少必填参数' }, { status: 400 });
        }
        return await addRestrictionAction(userId, featureType, reason, riskLevel, durationHours);
      
      case 'remove_restriction':
        if (!restrictionId) return NextResponse.json({ error: '缺少restrictionId' }, { status: 400 });
        return await removeRestrictionAction(restrictionId);
      
      case 'clear_user_restrictions':
        if (!userId) return NextResponse.json({ error: '缺少userId' }, { status: 400 });
        return await clearUserRestrictionsAction(userId);

      default:
        return NextResponse.json({ error: '未知操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('[AEGIS] Action error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '操作失败',
    }, { status: 500 });
  }
}

async function getStatus() {
  const db = await getDb();
  const stats = await getRestrictionStats();

  const learningStats = await db.execute(`
    SELECT COUNT(*) as total,
           COUNT(*) FILTER (WHERE was_correct = true) as correct,
           COUNT(*) FILTER (WHERE was_correct = false) as incorrect,
           AVG(confidence) as avg_confidence
    FROM aegis_learning_data WHERE created_at > NOW() - INTERVAL '24 hours'
  `);

  const profileStats = await db.execute(`
    SELECT COUNT(*) as total_users, AVG(reputation_score) as avg_reputation,
           AVG(risk_score) as avg_risk,
           COUNT(*) FILTER (WHERE risk_score > 70) as high_risk_users
    FROM aegis_user_profiles
  `);

  const patternStats = await db.execute(`
    SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE is_malicious = true) as malicious,
           AVG(confidence) as avg_confidence FROM aegis_behavior_patterns
  `);

  const learn = learningStats.rows[0] as any;
  const profiles = profileStats.rows[0] as any;
  const patterns = patternStats.rows[0] as any;

  let threatLevel = 'low';
  if (stats.active > 20 || Number(profiles.high_risk_users) > 10) threatLevel = 'high';
  else if (stats.active > 10 || Number(profiles.high_risk_users) > 5) threatLevel = 'medium';

  return NextResponse.json({
    success: true,
    data: {
      status: 'operational',
      threatLevel,
      autoProtectionEnabled: true,
      restrictions: {
        total: stats.total,
        active: stats.active,
        byFeature: stats.byFeature,
        byRiskLevel: stats.byRiskLevel,
      },
      learning: {
        totalEvents: Number(learn.total) || 0,
        correctDecisions: Number(learn.correct) || 0,
        incorrectDecisions: Number(learn.incorrect) || 0,
        accuracy: learn.total ? (Number(learn.correct) / Number(learn.total) * 100).toFixed(1) : 0,
        avgConfidence: Number(learn.avg_confidence) || 0,
      },
      profiles: {
        totalUsers: Number(profiles.total_users) || 0,
        avgReputation: Number(profiles.avg_reputation) || 50,
        avgRisk: Number(profiles.avg_risk) || 0,
        highRiskUsers: Number(profiles.high_risk_users) || 0,
      },
      patterns: {
        total: Number(patterns.total) || 0,
        malicious: Number(patterns.malicious) || 0,
        avgConfidence: Number(patterns.avg_confidence) || 0,
      },
      timestamp: new Date().toISOString(),
    },
  });
}

async function getRestrictions() {
  const db = await getDb();
  const result = await db.execute(`
    SELECT r.id, r.user_id, r.feature_type, r.reason, r.risk_level,
           r.restricted_at, r.expires_at, r.is_auto, u.email, u.username
    FROM user_feature_restrictions r
    LEFT JOIN users u ON r.user_id = u.id
    WHERE r.removed_at IS NULL AND (r.expires_at IS NULL OR r.expires_at > NOW())
    ORDER BY r.restricted_at DESC LIMIT 100
  `);

  const formatted = result.rows.map((row: any) => ({
    id: row.id, userId: row.user_id, email: row.email, username: row.username,
    featureType: row.feature_type,
    featureName: FEATURE_NAMES[row.feature_type as keyof typeof FEATURE_NAMES] || row.feature_type,
    reason: row.reason, riskLevel: row.risk_level, restrictedAt: row.restricted_at,
    expiresAt: row.expires_at, isAuto: row.is_auto, isPermanent: !row.expires_at,
    remainingTime: row.expires_at ? Math.max(0, new Date(row.expires_at).getTime() - Date.now()) : null,
  }));

  return NextResponse.json({ success: true, data: formatted });
}

async function getLearningData() {
  const db = await getDb();
  const result = await db.execute(`
    SELECT id, event_type, user_id, features, action_taken, confidence,
           was_correct, corrected_action, reward, created_at, feedback_at
    FROM aegis_learning_data ORDER BY created_at DESC LIMIT 100
  `);
  return NextResponse.json({ success: true, data: result.rows });
}

async function getPatterns() {
  const db = await getDb();
  const result = await db.execute(`
    SELECT id, pattern_type, pattern_data, confidence, occurrence_count,
           last_seen, is_malicious, tags, created_at
    FROM aegis_behavior_patterns ORDER BY occurrence_count DESC LIMIT 50
  `);
  return NextResponse.json({ success: true, data: result.rows });
}

async function getUserRestrictionsAPI(userId: number) {
  const result = await getUserRestrictions(userId);
  return NextResponse.json({ success: true, data: result });
}

async function addRestrictionAction(
  userId: number, featureType: string, reason: string, riskLevel?: string, durationHours?: number
) {
  const result = await aegis.restrict({
    userId, featureType: featureType as any, reason,
    riskLevel: riskLevel as any, durationHours,
  });
  return NextResponse.json({ success: result.success, message: result.success ? '限制已添加' : result.error });
}

async function removeRestrictionAction(restrictionId: number) {
  const result = await aegis.unrestrict(restrictionId);
  return NextResponse.json({ success: result.success, message: result.success ? '限制已移除' : '移除失败' });
}

async function clearUserRestrictionsAction(userId: number) {
  const db = await getDb();
  const result = await db.execute(`
    UPDATE user_feature_restrictions SET removed_at = NOW()
    WHERE user_id = ${userId} AND removed_at IS NULL
  `);
  return NextResponse.json({ success: true, message: `已清除用户 ${userId} 的所有限制`, count: result.rowCount });
}
