/**
 * LiquidGlassFilter — 全站液态玻璃折射滤镜（SVG 位移贴图）
 *
 * 原理：Apple Liquid Glass 的核心是"边缘折射"——玻璃边缘让背景产生真实的
 * 光学扭曲。这里用 feTurbulence 生成噪点 → feGaussianBlur 平滑 →
 * feDisplacementMap 对 backdrop 做位移映射，实现边缘向内的液体折射。
 *
 * 使用方式：在 CSS 中 backdrop-filter: url(#liquid-glass-refraction)
 * 仅 Chrome/Edge 支持 SVG backdrop 滤镜，其他浏览器自动回退到纯 blur。
 */
export default function LiquidGlassFilter() {
  return (
    <svg
      aria-hidden="true"
      style={{ position: 'fixed', width: 0, height: 0, pointerEvents: 'none', opacity: 0 }}
    >
      <defs>
        {/* 主折射滤镜：边缘向中心挤压，形成液态透镜感 */}
        <filter
          id="liquid-glass-refraction"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          {/* 微噪声提供折射的不规则性 */}
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.008 0.012"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          {/* 平滑噪声，让折射呈流体状而非颗粒状 */}
          <feGaussianBlur in="noise" stdDeviation="3" result="smoothNoise" />
          {/* 位移映射：边缘折射向内 12px */}
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothNoise"
            scale="14"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        {/* 强折射：用于大面板/弹窗，折射更深更震撼 */}
        <filter
          id="liquid-glass-refraction-strong"
          x="-25%"
          y="-25%"
          width="150%"
          height="150%"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.006 0.01"
            numOctaves="3"
            seed="3"
            result="noiseS"
          />
          <feGaussianBlur in="noiseS" stdDeviation="4" result="smoothNoiseS" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothNoiseS"
            scale="28"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
