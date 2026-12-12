import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '官方公告',
  description: '烬火论坛官方公告中心，查看社区重要通知、系统维护公告和活动信息',
};

export default function AnnouncementsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
