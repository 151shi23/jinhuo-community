import { NextResponse } from 'next/server';

/**
 * @deprecated 用户上传主题功能已移除
 * 主题由管理员通过可视化编辑器创建：/admin/theme-editor
 */
export async function POST() {
  return NextResponse.json(
    { error: '用户上传主题功能已下线，主题由管理员统一创建' },
    { status: 410 }
  );
}
