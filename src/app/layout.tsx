import type { Metadata, Viewport } from "next";
import { siteOrigin, SITE_NAME, SITE_DESCRIPTION } from "@/lib/site";
import "./globals.css";
import AutoCacheCleaner from "@/components/auto-cache-cleaner";
import CacheHelper from "@/components/cache-helper";

import ThemeWrapper from "@/components/theme-wrapper";
import NewYearDecorations from "@/components/newyear-decorations";
import ZhongkaoTheme from "@/components/zhongkao/ZhongkaoTheme";
import MusicWrapper from "@/components/music/MusicWrapper";
import BanChecker from "@/components/BanChecker";
import { AegisProvider } from "@/components/aegis/AegisProvider";
import PluginLoader from "@/components/PluginLoader";
import SecurityGuard from "@/components/SecurityGuard";
import HideCodeBadge from "@/components/HideCodeBadge";
import AIChatWidget from "@/components/ai/AIChatWidget";
import LayoutModifierInit from "@/components/LayoutModifierInit";
import ShareCodeDetector from "@/components/ShareCodeDetector";
import LiquidGlassFilter from "@/components/LiquidGlassFilter";
import OnlineHeartbeat from "@/components/OnlineHeartbeat";
import AdFloat from "@/components/AdFloat";

// 必须用 generateMetadata 运行时求值：静态 metadata 会在构建期固化
// siteOrigin()，部署构建机无 COZE_PROJECT_DOMAIN_DEFAULT 时 canonical 会变成 localhost
export async function generateMetadata(): Promise<Metadata> {
  const origin = siteOrigin();
  return {
    metadataBase: new URL(origin),
    title: {
      default: SITE_NAME,
      template: '%s | 方块社区',
    },
    description: SITE_DESCRIPTION,
    // 允许必应等全部搜索引擎收录
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true },
    },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      url: origin,
    },
    alternates: {
      canonical: '/',
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* Microsoft 网站验证 */}
        <meta name="msvalidate.01" content="213AA91B19479FCCCD53052372A404ED" />
        {/* 禁止浏览器缓存 */}
        <meta httpEquiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
        <meta httpEquiv="Pragma" content="no-cache" />
        <meta httpEquiv="Expires" content="0" />
      </head>
      <body
        className={`antialiased`}
      >
        <LiquidGlassFilter />
        <OnlineHeartbeat />
        <HideCodeBadge />
        <SecurityGuard />
        <LayoutModifierInit />
        <ThemeWrapper>
          <AutoCacheCleaner />
          <CacheHelper />
          <PluginLoader />
          <NewYearDecorations />
          <ZhongkaoTheme />
          <AegisProvider>
            <MusicWrapper>
              <BanChecker>
                {children}
              </BanChecker>
            </MusicWrapper>
          </AegisProvider>
          <AIChatWidget />
          <AdFloat />
          <ShareCodeDetector />
        </ThemeWrapper>
      </body>
    </html>
  );
}
