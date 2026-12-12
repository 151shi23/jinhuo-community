'use client';

/**
 * 震撼水印组件 - "方块烬火社"
 * 网格模式 + 渐变 + 动画效果
 */
export default function Watermark() {
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {/* 主旋转水印 - 巨大且醒目 */}
      <div 
        className="absolute inset-0 flex items-center justify-center"
        style={{
          animation: 'rotateWatermark 60s linear infinite',
        }}
      >
        <div 
          className="absolute"
          style={{
            fontSize: 'clamp(40px, 15vw, 120px)',
            fontWeight: '900',
            color: 'rgba(0, 0, 0, 0.15)',
            letterSpacing: '20px',
            transform: 'rotate(-25deg)',
            whiteSpace: 'nowrap',
            textShadow: '4px 4px 8px rgba(0,0,0,0.1)',
          }}
        >
          方块烬火社
        </div>
      </div>

      {/* 网格水印 - 重复覆盖 */}
      <div 
        className="absolute inset-0"
        style={{
          backgroundImage: `
            repeating-linear-gradient(
              0deg,
              transparent,
              transparent 200px,
              rgba(0, 0, 0, 0.03) 200px,
              rgba(0, 0, 0, 0.03) 205px
            ),
            repeating-linear-gradient(
              90deg,
              transparent,
              transparent 200px,
              rgba(0, 0, 0, 0.03) 200px,
              rgba(0, 0, 0, 0.03) 205px
            )
          `,
        }}
      />

      {/* 对角线水印阵列 */}
      <div className="absolute inset-0" style={{
        animation: 'slideWatermark 30s linear infinite',
      }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="absolute"
            style={{
              fontSize: 'clamp(24px, 6vw, 60px)',
              fontWeight: 'bold',
              color: 'rgba(0, 0, 0, 0.08)',
              letterSpacing: '8px',
              transform: `rotate(-25deg)`,
              left: `${(i * 12) - 10}%`,
              top: `${(i * 12) - 10}%`,
              whiteSpace: 'nowrap',
            }}
          >
            方块烬火社
          </div>
        ))}
      </div>

      {/* 反向对角线水印阵列 */}
      <div className="absolute inset-0" style={{
        animation: 'slideWatermark2 35s linear infinite reverse',
      }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="absolute"
            style={{
              fontSize: 'clamp(24px, 6vw, 60px)',
              fontWeight: 'bold',
              color: 'rgba(0, 0, 0, 0.06)',
              letterSpacing: '8px',
              transform: `rotate(25deg)`,
              right: `${(i * 12) - 10}%`,
              bottom: `${(i * 12) - 10}%`,
              whiteSpace: 'nowrap',
            }}
          >
            方块烬火社
          </div>
        ))}
      </div>

      {/* 中央醒目水印 */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div 
          className="absolute"
          style={{
            fontSize: 'clamp(60px, 20vw, 180px)',
            fontWeight: '900',
            color: 'rgba(0, 0, 0, 0.05)',
            letterSpacing: '30px',
            transform: 'rotate(0deg)',
            whiteSpace: 'nowrap',
            textShadow: '0 0 50px rgba(0,0,0,0.2)',
          }}
        >
          方块烬火社
        </div>
      </div>

      {/* 边角水印 */}
      <div className="absolute top-4 left-4">
        <div 
          style={{
            fontSize: 'clamp(16px, 4vw, 32px)',
            fontWeight: 'bold',
            color: 'rgba(0, 0, 0, 0.12)',
            letterSpacing: '4px',
            whiteSpace: 'nowrap',
          }}
        >
          方块烬火社
        </div>
      </div>
      <div className="absolute top-4 right-4">
        <div 
          style={{
            fontSize: 'clamp(16px, 4vw, 32px)',
            fontWeight: 'bold',
            color: 'rgba(0, 0, 0, 0.12)',
            letterSpacing: '4px',
            whiteSpace: 'nowrap',
          }}
        >
          方块烬火社
        </div>
      </div>
      <div className="absolute bottom-4 left-4">
        <div 
          style={{
            fontSize: 'clamp(16px, 4vw, 32px)',
            fontWeight: 'bold',
            color: 'rgba(0, 0, 0, 0.12)',
            letterSpacing: '4px',
            whiteSpace: 'nowrap',
          }}
        >
          方块烬火社
        </div>
      </div>
      <div className="absolute bottom-4 right-4">
        <div 
          style={{
            fontSize: 'clamp(16px, 4vw, 32px)',
            fontWeight: 'bold',
            color: 'rgba(0, 0, 0, 0.12)',
            letterSpacing: '4px',
            whiteSpace: 'nowrap',
          }}
        >
          方块烬火社
        </div>
      </div>

      <style jsx global>{`
        @keyframes rotateWatermark {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes slideWatermark {
          0% {
            transform: translateY(-50px);
          }
          50% {
            transform: translateY(50px);
          }
          100% {
            transform: translateY(-50px);
          }
        }

        @keyframes slideWatermark2 {
          0% {
            transform: translateY(50px);
          }
          50% {
            transform: translateY(-50px);
          }
          100% {
            transform: translateY(50px);
          }
        }
      `}</style>
    </div>
  );
}
