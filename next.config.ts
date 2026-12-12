import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 优化图片
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'coze-coding-project.tos.coze.site',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
      },
      {
        protocol: 'https',
        hostname: '*.coze.site',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // 图片缓存优化
    minimumCacheTTL: 60 * 60 * 24 * 7, // 7天
  },
  
  // 启用静态优化
  output: 'standalone',
  
  // 压缩输出
  compress: true,
  
  // 生产环境性能优化
  poweredByHeader: false,
  
  // 禁止缓存配置（动态内容）
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
          // 安全头
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // 安全加固：补全 Content-Security-Policy
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apmplus.volces.com https://lf-cdn-tos.bytescm.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://apmplus.volces.com https://*.coze.site https://*.coze.cn wss://*.coze.site wss://*.coze.cn; media-src 'self' https:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          // 安全加固：移除 Access-Control-Allow-Credentials: true
          // 认证使用 Bearer Token（非 Cookie），不需要 credentials
          // Access-Control-Allow-Origin 改为在 middleware.ts 中动态设置白名单
          { key: 'Access-Control-Allow-Methods', value: 'GET,OPTIONS,PATCH,DELETE,POST,PUT' },
          { key: 'Access-Control-Allow-Headers', value: 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Client-Type, X-Software-Version' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          // API安全头
          { key: 'X-RateLimit-Limit', value: '300' },
          { key: 'X-RateLimit-Window', value: '60' },
        ],
      },
      // 静态资源长缓存
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      // 图片缓存
      {
        source: '/_next/image',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400' },
        ],
      },
    ];
  },
  
  // 重定向配置
  async redirects() {
    return [];
  },
  
  // API 路由配置 - 增加请求体大小限制
  experimental: {
    optimizePackageImports: ['lucide-react', '@uiw/react-md-editor'],
    serverActions: {
      bodySizeLimit: '50mb',
    },
    // 启用优化
    optimizeCss: true,
  },
  
  // 显式启用 Turbopack
  turbopack: {},
  
  // API 配置 - 外部包（用于处理原生模块）
  serverExternalPackages: ['sharp', 'bcryptjs'],
  
  // 性能优化配置
  reactStrictMode: true,
};

export default nextConfig;
