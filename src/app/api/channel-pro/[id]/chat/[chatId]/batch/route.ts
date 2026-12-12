export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * POST /api/channel-pro/[id]/chat/[chatId]/batch
 * 批量操作
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, action, targetUserIds, messageIds, duration, reason } = body;

    if (!userId || !action) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限执行此操作' }, { status: 403 });
    }

    // 处理不同的批量操作
    switch (action) {
      case 'batch-mute': {
        // 批量禁言
        if (!targetUserIds || !Array.isArray(targetUserIds) || targetUserIds.length === 0) {
          return NextResponse.json({ success: false, error: '缺少目标用户ID' }, { status: 400 });
        }

        // 计算禁言到期时间
        const muteUntil = duration ? new Date(Date.now() + duration * 60 * 1000) : null;

        let successCount = 0;
        const failedUsers: { userId: number; reason: string }[] = [];

        for (const targetId of targetUserIds) {
          const targetIdInt = parseInt(targetId);

          // 检查是否是频道所有者或管理员
          const ownerCheck = Number(channel.owner_id) === targetIdInt;
          const adminCheckResult = await db.execute(`
            SELECT id FROM channel_pro_admins 
            WHERE channel_id = ${channelId} AND user_id = ${targetIdInt}
          `);
          const isAdminTarget = adminCheckResult.rows.length > 0;

          if (ownerCheck || isAdminTarget) {
            failedUsers.push({ userId: targetIdInt, reason: '无法禁言管理员' });
            continue;
          }

          try {
            await db.execute(`
              UPDATE channel_pro_members
              SET is_muted = true,
                  muted_until = ${muteUntil ? `'${muteUntil.toISOString()}'` : 'NULL'},
                  mute_reason = ${reason ? `'${reason.replace(/'/g, "''")}'` : 'NULL'}
              WHERE channel_id = ${channelId} AND user_id = ${targetIdInt}
            `);
            successCount++;
          } catch (err) {
            failedUsers.push({ userId: targetIdInt, reason: '更新失败' });
          }
        }

        return NextResponse.json({
          success: true,
          message: `成功禁言 ${successCount} 人`,
          results: {
            successCount,
            failedCount: failedUsers.length,
            failedUsers
          }
        });
      }

      case 'batch-unmute': {
        // 批量解禁
        if (!targetUserIds || !Array.isArray(targetUserIds) || targetUserIds.length === 0) {
          return NextResponse.json({ success: false, error: '缺少目标用户ID' }, { status: 400 });
        }

        const targetIdsList = targetUserIds.map(id => parseInt(id));
        const targetIdsStr = targetIdsList.join(',');

        await db.execute(`
          UPDATE channel_pro_members
          SET is_muted = false,
              muted_until = NULL,
              mute_reason = NULL
          WHERE channel_id = ${channelId} 
            AND user_id IN (${targetIdsStr})
        `);

        return NextResponse.json({
          success: true,
          message: `成功解禁 ${targetIdsList.length} 人`
        });
      }

      case 'batch-remove': {
        // 批量移除成员
        if (!targetUserIds || !Array.isArray(targetUserIds) || targetUserIds.length === 0) {
          return NextResponse.json({ success: false, error: '缺少目标用户ID' }, { status: 400 });
        }

        let successCount = 0;
        const failedUsers: { userId: number; reason: string }[] = [];

        for (const targetId of targetUserIds) {
          const targetIdInt = parseInt(targetId);

          // 检查是否是频道所有者或管理员
          const ownerCheck = Number(channel.owner_id) === targetIdInt;
          const adminCheckResult = await db.execute(`
            SELECT id FROM channel_pro_admins 
            WHERE channel_id = ${channelId} AND user_id = ${targetIdInt}
          `);
          const isAdminTarget = adminCheckResult.rows.length > 0;

          if (ownerCheck || isAdminTarget) {
            failedUsers.push({ userId: targetIdInt, reason: '无法移除管理员' });
            continue;
          }

          try {
            // 先移除该用户在所有群聊中的角色
            await db.execute(`
              DELETE FROM channel_pro_chat_participants
              WHERE user_id = ${targetIdInt}
            `);

            // 再移除频道成员
            await db.execute(`
              DELETE FROM channel_pro_members
              WHERE channel_id = ${channelId} AND user_id = ${targetIdInt}
            `);

            successCount++;
          } catch (err) {
            failedUsers.push({ userId: targetIdInt, reason: '删除失败' });
          }
        }

        return NextResponse.json({
          success: true,
          message: `成功移除 ${successCount} 人`,
          results: {
            successCount,
            failedCount: failedUsers.length,
            failedUsers
          }
        });
      }

      case 'batch-delete-messages': {
        // 批量删除消息
        if (!messageIds || !Array.isArray(messageIds) || messageIds.length === 0) {
          return NextResponse.json({ success: false, error: '缺少消息ID' }, { status: 400 });
        }

        // 如果不是管理员，只能删除自己的消息
        let deleteCondition = `id IN (${messageIds.join(',')})`;
        if (!isOwner && !isAdmin) {
          deleteCondition += ` AND user_id = ${userIdInt}`;
        }

        await db.execute(`
          UPDATE channel_pro_chat_messages
          SET deleted = true
          WHERE ${deleteCondition}
        `);

        return NextResponse.json({
          success: true,
          message: '消息已删除'
        });
      }

      default:
        return NextResponse.json({ success: false, error: '不支持的操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('批量操作失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/batch
 * 批量查询
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    const db = await getDb();
    const { id, chatId } = await params;
    const url = new URL(request.url);
    const userId = url.searchParams.get('userId');
    const action = url.searchParams.get('action');

    if (!userId || !action) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查成员权限
    const memberResult = await db.execute(`
      SELECT id FROM channel_pro_members 
      WHERE channel_id = ${parseInt(id)} AND user_id = ${userIdInt}
    `);

    if (memberResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '无权限查看' }, { status: 403 });
    }

    switch (action) {
      case 'pinned-messages': {
        // 获取置顶消息
        const result = await db.execute(`
          SELECT m.*, u.username, u.avatar
          FROM channel_pro_chat_messages m
          LEFT JOIN users u ON m.user_id = u.id
          WHERE m.chat_id = ${parseInt(chatId)} 
            AND m.is_pinned = true 
            AND m.deleted = false
          ORDER BY m.created_at DESC
        `);

        return NextResponse.json({
          success: true,
          messages: result.rows
        });
      }

      default:
        return NextResponse.json({ success: false, error: '不支持的操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('批量查询失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
