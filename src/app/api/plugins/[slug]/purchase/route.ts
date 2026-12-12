import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * POST /api/plugins/[slug]/purchase - 购买/安装插件
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const db = await getDb();

    // 临时使用第一个用户
    const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '请先登录' },
        { status: 401 }
      );
    }
    const userId = (userResult.rows[0] as any).id;

    // 获取插件信息
    const pluginResult = await db.execute(`
      SELECT * FROM plugins WHERE slug = '${slug}' AND status = 'approved'
    `);

    if (pluginResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '插件不存在或未上架' },
        { status: 404 }
      );
    }

    const plugin = pluginResult.rows[0] as any;

    // 检查是否已购买/安装
    const existingResult = await db.execute(`
      SELECT * FROM user_installed_plugins
      WHERE user_id = ${userId} AND plugin_id = ${plugin.id}
    `);

    if (existingResult.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: '您已经安装了此插件' },
        { status: 400 }
      );
    }

    // 获取最新版本
    const versionResult = await db.execute(`
      SELECT version FROM plugin_versions
      WHERE plugin_id = ${plugin.id} AND status = 'approved'
      ORDER BY created_at DESC
      LIMIT 1
    `);

    const version = (versionResult.rows[0] as any)?.version || '1.0.0';

    // 如果是付费插件，检查余额并扣款
    if (plugin.type === 'paid' && plugin.price > 0) {
      // 获取用户余额
      const balanceResult = await db.execute(`
        SELECT points FROM users WHERE id = ${userId}
      `);

      const userBalance = (balanceResult.rows[0] as any)?.points || 0;

      if (userBalance < plugin.price) {
        return NextResponse.json(
          { success: false, error: `🔥币不足，需要 ${plugin.price}🔥` },
          { status: 400 }
        );
      }

      // 计算分成（作者90%，平台10%）
      const authorEarning = Math.floor(plugin.price * 0.9);
      const platformFee = plugin.price - authorEarning;

      // 扣除用户余额
      await db.execute(`
        UPDATE users SET points = points - ${plugin.price} WHERE id = ${userId}
      `);

      // 增加作者余额
      await db.execute(`
        UPDATE users SET points = points + ${authorEarning} WHERE id = ${plugin.author_id}
      `);

      // 记录购买
      await db.execute(`
        INSERT INTO plugin_purchases (plugin_id, user_id, price, author_earning, platform_fee)
        VALUES (${plugin.id}, ${userId}, ${plugin.price}, ${authorEarning}, ${platformFee})
      `);

      // 更新插件销量
      await db.execute(`
        UPDATE plugins SET
          purchase_count = purchase_count + 1,
          total_income = total_income + ${plugin.price}
        WHERE id = ${plugin.id}
      `);
    }

    // 安装插件
    await db.execute(`
      INSERT INTO user_installed_plugins (user_id, plugin_id, version)
      VALUES (${userId}, ${plugin.id}, '${version}')
    `);

    // 更新下载量
    await db.execute(`
      UPDATE plugins SET download_count = download_count + 1 WHERE id = ${plugin.id}
    `);

    return NextResponse.json({
      success: true,
      message: plugin.type === 'paid' ? '购买并安装成功' : '安装成功',
      data: { version },
    });
  } catch (error) {
    console.error('购买/安装插件失败:', error);
    return NextResponse.json(
      { success: false, error: '购买/安装插件失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/plugins/[slug]/purchase - 卸载插件
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const db = await getDb();

    const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '请先登录' },
        { status: 401 }
      );
    }
    const userId = (userResult.rows[0] as any).id;

    // 获取插件
    const pluginResult = await db.execute(`
      SELECT id FROM plugins WHERE slug = '${slug}'
    `);

    if (pluginResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '插件不存在' },
        { status: 404 }
      );
    }

    const pluginId = (pluginResult.rows[0] as any).id;

    // 删除安装记录
    await db.execute(`
      DELETE FROM user_installed_plugins
      WHERE user_id = ${userId} AND plugin_id = ${pluginId}
    `);

    return NextResponse.json({
      success: true,
      message: '插件已卸载',
    });
  } catch (error) {
    console.error('卸载插件失败:', error);
    return NextResponse.json(
      { success: false, error: '卸载插件失败' },
      { status: 500 }
    );
  }
}
