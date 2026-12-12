import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// POST: 绑定邀请码
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { userId, code } = await request.json();

    if (!userId || !code) {
      return NextResponse.json({ error: '缺少用户ID或邀请码' }, { status: 400 });
    }

    // 查找邀请码对应的用户
    const codeResult = await db.execute(
      `SELECT user_id FROM invitation_codes WHERE code = '${code}'`
    );

    if (codeResult.rows.length === 0) {
      return NextResponse.json({ error: '邀请码不存在' }, { status: 404 });
    }

    const inviterId = codeResult.rows[0].user_id;

    // 不能邀请自己
    if (inviterId === userId) {
      return NextResponse.json({ error: '不能使用自己的邀请码' }, { status: 400 });
    }

    // 检查用户是否已被邀请
    const existingInvitee = await db.execute(
      `SELECT id FROM invitation_bind_records WHERE invitee_id = ${userId}`
    );

    if (existingInvitee.rows.length > 0) {
      return NextResponse.json({ error: '您已经被邀请过了' }, { status: 400 });
    }

    const now = new Date().toISOString();

    // 创建邀请绑定记录
    await db.execute(
      `INSERT INTO invitation_bind_records (inviter_id, invitee_id, invitation_code, bind_time) VALUES (${inviterId}, ${userId}, '${code}', '${now}')`
    );

    // 更新邀请人的邀请人数
    await db.execute(
      `UPDATE invitation_codes SET invite_count = invite_count + 1 WHERE user_id = ${inviterId}`
    );

    // 双方抽奖次数 +1
    const newLotteryTimes = 1;

    // 获取邀请人当前的抽奖次数
    const inviterLotteryResult = await db.execute(
      `SELECT lottery_times FROM user_lottery_info WHERE user_id = ${inviterId}`
    );

    if (inviterLotteryResult.rows.length > 0) {
      await db.execute(
        `UPDATE user_lottery_info SET lottery_times = lottery_times + ${newLotteryTimes}, updated_at = '${now}' WHERE user_id = ${inviterId}`
      );
    } else {
      await db.execute(
        `INSERT INTO user_lottery_info (user_id, lottery_times, updated_at) VALUES (${inviterId}, ${newLotteryTimes}, '${now}')`
      );
    }

    // 获取被邀请人当前的抽奖次数
    const inviteeLotteryResult = await db.execute(
      `SELECT lottery_times FROM user_lottery_info WHERE user_id = ${userId}`
    );

    if (inviteeLotteryResult.rows.length > 0) {
      await db.execute(
        `UPDATE user_lottery_info SET lottery_times = lottery_times + ${newLotteryTimes}, updated_at = '${now}' WHERE user_id = ${userId}`
      );
    } else {
      await db.execute(
        `INSERT INTO user_lottery_info (user_id, lottery_times, updated_at) VALUES (${userId}, ${newLotteryTimes}, '${now}')`
      );
    }

    // 检查是否达到里程碑奖励
    const inviteCountResult = await db.execute(
      `SELECT invite_count FROM invitation_codes WHERE user_id = ${inviterId}`
    );
    const inviteCount: number = Number(inviteCountResult.rows[0]?.invite_count || 0);

    // 检查里程碑是否已奖励
    const milestoneResult = await db.execute(
      `SELECT id FROM invitation_milestones WHERE user_id = ${inviterId} AND invite_count = ${inviteCount}`
    );

    // 里程碑奖励：1人+1次，3人+2次，5人+4次，10人+6次
    const milestoneRewards: Record<number, number> = {
      1: 1,
      3: 2,
      5: 4,
      10: 6,
    };

    const reward = milestoneRewards[inviteCount];
    if (reward && milestoneResult.rows.length === 0) {
      // 创建里程碑记录
      await db.execute(
        `INSERT INTO invitation_milestones (user_id, invite_count, lottery_bonus, achieved_at) VALUES (${inviterId}, ${inviteCount}, ${reward}, '${now}')`
      );

      // 增加抽奖次数
      await db.execute(
        `UPDATE user_lottery_info SET lottery_times = lottery_times + ${reward}, updated_at = '${now}' WHERE user_id = ${inviterId}`
      );
    }

    return NextResponse.json({
      success: true,
      message: '绑定成功，双方获得1次抽奖机会',
      inviteCount,
      milestoneReward: reward || null,
    });

  } catch (error) {
    console.error('绑定邀请码失败:', error);
    return NextResponse.json(
      { error: '绑定邀请码失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
