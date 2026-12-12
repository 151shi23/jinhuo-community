/**
 * 管理员邮箱配置（占位值）
 *
 * 部署或二次开发时，请将下面的占位邮箱替换为你自己的管理员邮箱：
 * - SUPER_ADMIN_EMAIL：超级管理员（拥有终端等高危权限）
 * - ADMIN_EMAILS：全部管理员（含超级管理员）
 * - MODERATOR_EMAILS：内容审核员
 *
 * 注意：源码中多处鉴权判断会与本清单比对，替换时请一并搜索替换。
 */

export const SUPER_ADMIN_EMAIL = 'superadmin@example.com';

export const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
  'admin4@example.com',
  'techsupport@example.com',
  'admin5@example.com',
];

export const MODERATOR_EMAILS = [
  'admin4@example.com',
];

export const isAdminEmail = (email: string): boolean => {
  return ADMIN_EMAILS.includes(email);
};

export const isSuperAdminEmail = (email: string): boolean => {
  return email === SUPER_ADMIN_EMAIL;
};

export const isModeratorEmail = (email: string): boolean => {
  return MODERATOR_EMAILS.includes(email);
};
