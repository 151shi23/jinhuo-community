/**
 * 客户端注册/标识 API
 * 
 * 功能：
 * 1. 安卓端设备注册与标识
 * 2. 生成客户端唯一 token
 * 3. 返回初始化数据（在线人数、广告、公告等）
 * 
 * 用途：安卓应用启动时调用，获取客户端标识和初始化数据
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { ensureOnlineUsersTables } from '@/lib/db-init-online';

// 生成客户端 token
function generateClientToken(deviceId: string, platform: string): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `client_${platform}_${deviceId.substring(0, 8)}_${timestamp}_${random}`;
}

/**
 * POST /api/client/register
 * 
 * 安卓端注册/标识
 * 
 * 请求体：
 * {
 *   "device_id": "设备唯一标识",
 *   "platform": "android",
 *   "app_version": "1.0.0",
 *   "os_version": "13",
 *   "device_model": "Pixel 7",
 *   "device_brand": "Google",
 *   "screen_width": 1080,
 *   "screen_height": 2400,
 *   "user_id": 123  // 可选，已登录用户
 * }
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    await ensureOnlineUsersTables();

    const body = await request.json();
    const {
      device_id,
      platform = 'android',
      app_version,
      os_version,
      device_model,
      device_brand,
      screen_width,
      screen_height,
      user_id,
    } = body;

    if (!device_id) {
      return NextResponse.json(
        { error: '缺少设备标识 device_id' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const now = new Date().toISOString();
    const clientToken = generateClientToken(device_id, platform);
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const userAgent = request.headers.get('user-agent') || `Android/${os_version} App/${app_version}`;

    // 确保客户端表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS client_devices (
        id SERIAL PRIMARY KEY,
        device_id VARCHAR(255) UNIQUE NOT NULL,
        platform VARCHAR(50) DEFAULT 'android',
        client_token VARCHAR(255),
        app_version VARCHAR(50),
        os_version VARCHAR(50),
        device_model VARCHAR(100),
        device_brand VARCHAR(100),
        screen_width INTEGER,
        screen_height INTEGER,
        user_id INTEGER,
        ip_address VARCHAR(50),
        user_agent TEXT,
        is_active BOOLEAN DEFAULT true,
        last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 插入或更新设备记录
    await db.execute(`
      INSERT INTO client_devices (device_id, platform, client_token, app_version, os_version, device_model, device_brand, screen_width, screen_height, user_id, ip_address, user_agent, last_active_at)
      VALUES ('${device_id.replace(/'/g, "''")}', '${platform}', '${clientToken}', '${app_version || ''}', '${os_version || ''}', '${(device_model || '').replace(/'/g, "''")}', '${(device_brand || '').replace(/'/g, "''")}', ${screen_width || 0}, ${screen_height || 0}, ${user_id || null}, '${ipAddress}', '${userAgent.replace(/'/g, "''")}', '${now}')
      ON CONFLICT (device_id)
      DO UPDATE SET
        client_token = '${clientToken}',
        app_version = '${app_version || ''}',
        os_version = '${os_version || ''}',
        device_model = '${(device_model || '').replace(/'/g, "''")}',
        device_brand = '${(device_brand || '').replace(/'/g, "''")}',
        screen_width = ${screen_width || 0},
        screen_height = ${screen_height || 0},
        user_id = ${user_id || null},
        ip_address = '${ipAddress}',
        user_agent = '${userAgent.replace(/'/g, "''")}',
        last_active_at = '${now}',
        is_active = true
    `);

    // 如果用户已登录，更新在线状态
    if (user_id) {
      await db.execute(`
        INSERT INTO online_users (user_id, last_heartbeat, user_agent, ip_address)
        VALUES (${user_id}, '${now}', '${userAgent.replace(/'/g, "''")}', '${ipAddress}')
        ON CONFLICT (user_id)
        DO UPDATE SET
          last_heartbeat = '${now}',
          user_agent = '${userAgent.replace(/'/g, "''")}',
          ip_address = '${ipAddress}'
      `);
    }

    // 获取在线人数
    const timeoutThreshold = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const onlineResult = await db.execute(`
      SELECT COUNT(*) as count FROM online_users WHERE last_heartbeat > '${timeoutThreshold}'
    `);
    const onlineCount = parseInt(String(onlineResult?.rows?.[0]?.count || '0'));

    // 获取广告/轮播图
    let banners: any[] = [];
    try {
      const bannerResult = await db.execute(`
        SELECT * FROM banners WHERE is_active = true ORDER BY display_order ASC, created_at DESC LIMIT 10
      `);
      banners = (bannerResult?.rows || []).map((b: any) => ({
        id: b.id,
        title: b.title || '',
        description: b.description || '',
        imageUrl: b.image_url || '',
        link: b.link || '',
        displayOrder: b.display_order,
      }));
    } catch {
      // banners 表可能不存在
    }

    // 获取公告（从 site_notices 表）
    let announcements: any[] = [];
    try {
      const annResult = await db.execute(`
        SELECT id, title, slug, category, summary, cover_image, pinned, status, views, created_at, published_at
        FROM site_notices
        WHERE status = 1
        ORDER BY pinned DESC, published_at DESC
        LIMIT 5
      `);
      announcements = (annResult?.rows || []).map((a: any) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        category: a.category || 'system',
        summary: a.summary || '',
        coverImage: a.cover_image || null,
        pinned: a.pinned || 0,
        views: a.views || 0,
        createdAt: a.created_at,
        publishedAt: a.published_at,
      }));
    } catch {
      // site_notices 表可能不存在
    }

    return NextResponse.json({
      success: true,
      data: {
        client_token: clientToken,
        device_id: device_id,
        platform: platform,
        registered_at: now,
      },
      init_data: {
        online_count: onlineCount,
        banners: banners,
        announcements: announcements,
        server_time: now,
      },
    });
  } catch (error) {
    console.error('客户端注册失败:', error);
    return NextResponse.json(
      { error: '客户端注册失败' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/client/register?device_id=xxx
 * 
 * 查询设备状态
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get('device_id');

    if (!deviceId) {
      return NextResponse.json(
        { error: '缺少 device_id 参数' },
        { status: 400 }
      );
    }

    await ensureAllTables();
    const db = await getDb();

    // 确保表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS client_devices (
        id SERIAL PRIMARY KEY,
        device_id VARCHAR(255) UNIQUE NOT NULL,
        platform VARCHAR(50) DEFAULT 'android',
        client_token VARCHAR(255),
        app_version VARCHAR(50),
        os_version VARCHAR(50),
        device_model VARCHAR(100),
        device_brand VARCHAR(100),
        screen_width INTEGER,
        screen_height INTEGER,
        user_id INTEGER,
        ip_address VARCHAR(50),
        user_agent TEXT,
        is_active BOOLEAN DEFAULT true,
        last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const result = await db.execute(`
      SELECT * FROM client_devices WHERE device_id = '${deviceId.replace(/'/g, "''")}'
    `);

    if (!result?.rows?.length) {
      return NextResponse.json({
        success: true,
        exists: false,
        message: '设备未注册，请调用 POST 注册',
      });
    }

    const device = result.rows[0];
    return NextResponse.json({
      success: true,
      exists: true,
      device: {
        device_id: device.device_id,
        platform: device.platform,
        client_token: device.client_token,
        app_version: device.app_version,
        device_model: device.device_model,
        device_brand: device.device_brand,
        user_id: device.user_id,
        is_active: device.is_active,
        last_active_at: device.last_active_at,
        created_at: device.created_at,
      },
    });
  } catch (error) {
    console.error('查询设备状态失败:', error);
    return NextResponse.json(
      { error: '查询设备状态失败' },
      { status: 500 }
    );
  }
}
