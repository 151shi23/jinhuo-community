'use client';

import { useState, useEffect, useRef } from 'react';

interface CaptchaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onFail: () => void;
}

type CaptchaType = 'rotate' | 'slide' | 'click' | 'math';
type CaptchaState = 'idle' | 'loading' | 'success' | 'failed';

export default function CaptchaModal({ isOpen, onClose, onSuccess, onFail }: CaptchaModalProps) {
  const [captchaType, setCaptchaType] = useState<CaptchaType>('rotate');
  const [captchaState, setCaptchaState] = useState<CaptchaState>('idle');
  const [attempts, setAttempts] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rotation, setRotation] = useState(0);
  const [targetRotation, setTargetRotation] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [sliderWidth, setSliderWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const slideRef = useRef<HTMLDivElement>(null);
  const [targetPosition, setTargetPosition] = useState(0);
  const [mathQuestion, setMathQuestion] = useState('');
  const [mathAnswer, setMathAnswer] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [clickPoints, setClickPoints] = useState<{x: number, y: number}[]>([]);
  const [targetShapes, setTargetShapes] = useState<{x: number, y: number, color: string}[]>([]);

  // 随机选择验证码类型并初始化
  useEffect(() => {
    if (isOpen) {
      const types: CaptchaType[] = ['rotate', 'slide', 'click', 'math'];
      const selectedType = types[Math.floor(Math.random() * types.length)];
      setCaptchaType(selectedType);
      setAttempts(0);
      setCaptchaState('idle');

      // 根据选中的类型初始化
      switch (selectedType) {
        case 'rotate':
          setTargetRotation(Math.floor(Math.random() * 360));
          setRotation(0);
          break;
        case 'slide':
          setSliderWidth(0);
          setDragX(0);
          // 设置目标位置为 150-250 之间的随机值（更容易控制）
          setTargetPosition(Math.floor(Math.random() * 100) + 150);
          break;
        case 'click':
          generateClickCaptcha();
          break;
        case 'math':
          generateMathCaptcha();
          break;
      }
    }
  }, [isOpen]);

  // 重置验证码（验证失败时使用）
  const resetCaptcha = () => {
    switch (captchaType) {
      case 'rotate':
        setTargetRotation(Math.floor(Math.random() * 360));
        setRotation(0);
        break;
      case 'slide':
        setSliderWidth(0);
        setDragX(0);
        setTargetPosition(Math.floor(Math.random() * 100) + 150);
        break;
      case 'click':
        generateClickCaptcha();
        break;
      case 'math':
        generateMathCaptcha();
        break;
    }
  };

  // 生成点击验证码
  const generateClickCaptcha = () => {
    const shapes = [];
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'];
    for (let i = 0; i < 5; i++) {
      shapes.push({
        x: Math.random() * 200 + 50,
        y: Math.random() * 200 + 50,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
    console.log('生成的圆圈:', shapes); // 调试日志
    setTargetShapes(shapes);
    setClickPoints([]);
  };

  // 生成数学验证码
  const generateMathCaptcha = () => {
    const operators = ['+', '-', '*'];
    const operator = operators[Math.floor(Math.random() * operators.length)];
    let num1, num2, answer;

    switch (operator) {
      case '+':
        num1 = Math.floor(Math.random() * 50) + 1;
        num2 = Math.floor(Math.random() * 50) + 1;
        answer = num1 + num2;
        break;
      case '-':
        num1 = Math.floor(Math.random() * 50) + 20;
        num2 = Math.floor(Math.random() * 20) + 1;
        answer = num1 - num2;
        break;
      case '*':
        num1 = Math.floor(Math.random() * 10) + 1;
        num2 = Math.floor(Math.random() * 10) + 1;
        answer = num1 * num2;
        break;
      default:
        // 默认使用加法
        num1 = 5;
        num2 = 3;
        answer = num1 + num2;
        break;
    }

    const question = `${num1} ${operator} ${num2} = ?`;
    console.log('生成的数学题:', question, '正确答案:', answer); // 调试日志
    setMathQuestion(question);
    setCorrectAnswer(answer);
    setMathAnswer('');
  };

  // 验证旋转
  const verifyRotation = () => {
    const diff = Math.abs(rotation - targetRotation);
    const normalizedDiff = Math.min(diff, 360 - diff);
    // 扩大容错范围到 30 度，使其更容易通过
    return normalizedDiff <= 30;
  };

  // 验证滑块
  const verifySlide = () => {
    // 扩大容错范围到 +/- 20，使其更容易通过
    return Math.abs(dragX - targetPosition) <= 20;
  };

  // 验证点击
  const verifyClick = () => {
    if (clickPoints.length !== targetShapes.length) return false;
    return true;
  };

  // 验证数学
  const verifyMath = () => {
    if (!mathAnswer || mathAnswer.trim() === '') {
      console.log('验证失败: 答案为空');
      return false;
    }

    const userAnswer = parseInt(mathAnswer.trim());
    console.log('验证数学题:', {
      userAnswer,
      correctAnswer,
      mathAnswer,
      mathQuestion,
      isCorrect: userAnswer === correctAnswer
    });

    if (isNaN(userAnswer)) {
      console.log('验证失败: 答案不是有效数字');
      return false;
    }

    return userAnswer === correctAnswer;
  };

  // 提交验证
  const handleSubmit = () => {
    let success = false;

    switch (captchaType) {
      case 'rotate':
        success = verifyRotation();
        break;
      case 'slide':
        success = verifySlide();
        break;
      case 'click':
        success = verifyClick();
        break;
      case 'math':
        success = verifyMath();
        break;
    }

    if (success) {
      setCaptchaState('success');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 500);
    } else {
      setCaptchaState('failed');
      setAttempts(attempts + 1);
      setTimeout(() => {
        if (attempts >= 2) {
          onFail();
          onClose();
        } else {
          setCaptchaState('idle');
          resetCaptcha();
        }
      }, 1000);
    }
  };

  // 旋转滑块处理
  const handleRotateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRotation(parseInt(e.target.value));
  };

  // 滑块拖动处理 - 使用鼠标/触摸事件
  const handleSlideStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleSlideMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDragging || !slideRef.current) return;

    e.preventDefault();
    const rect = slideRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const x = clientX - rect.left;

    // 限制范围在 0-300
    const newX = Math.max(0, Math.min(300, x));
    setDragX(newX);
    setSliderWidth(newX);
  };

  const handleSlideEnd = () => {
    setIsDragging(false);
  };

  // 添加全局事件监听，确保拖拽不丢失
  useEffect(() => {
    if (isDragging) {
      const handleMouseMove = (e: MouseEvent) => {
        if (!slideRef.current) return;
        const rect = slideRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const newX = Math.max(0, Math.min(300, x));
        setDragX(newX);
        setSliderWidth(newX);
      };

      const handleMouseUp = () => {
        setIsDragging(false);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleMouseMove as any);
      window.addEventListener('touchend', handleMouseUp);

      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        window.removeEventListener('touchmove', handleMouseMove as any);
        window.removeEventListener('touchend', handleMouseUp);
      };
    }
  }, [isDragging]);

  // 保留原有的 range input 作为后备方案
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDragX(parseInt(e.target.value));
    setSliderWidth(parseInt(e.target.value));
  };

  // 点击验证码画布
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();

    // 计算点击位置相对于canvas的坐标
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    console.log('点击位置:', { x, y, clickPoints: clickPoints.length, targetShapes: targetShapes.length }); // 调试日志

    if (clickPoints.length < targetShapes.length) {
      setClickPoints([...clickPoints, { x, y }]);
    }
  };

  // 绘制点击验证码
  useEffect(() => {
    if (captchaType === 'click' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 清除画布
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // 设置背景色
      ctx.fillStyle = '#f3f4f6';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 添加网格背景，使点击更精确
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 0.5;
      for (let i = 0; i <= 300; i += 30) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 300);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(300, i);
        ctx.stroke();
      }

      // 绘制目标形状 - 增大尺寸和边框
      targetShapes.forEach((shape, index) => {
        // 外圈边框
        ctx.beginPath();
        ctx.arc(shape.x, shape.y, 30, 0, Math.PI * 2);
        ctx.fillStyle = shape.color;
        ctx.fill();
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 3;
        ctx.stroke();

        // 内圈高亮
        ctx.beginPath();
        ctx.arc(shape.x, shape.y, 15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fill();

        // 添加序号标记
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((index + 1).toString(), shape.x, shape.y);
      });

      // 绘制用户点击标记 - 更明显的标记
      clickPoints.forEach((point, index) => {
        // 外圈
        ctx.beginPath();
        ctx.arc(point.x, point.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#1f2937';
        ctx.fill();

        // 内圈白色
        ctx.beginPath();
        ctx.arc(point.x, point.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // 添加序号
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 8px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((index + 1).toString(), point.x, point.y);
      });
    }
  }, [captchaType, targetShapes, clickPoints]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="lg-modal p-6 w-full max-w-md mx-4">
        {/* 标题 */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-[#e5e7eb]">人机验证</h2>
          <button
            onClick={onClose}
            className="text-[#6b7280] hover:text-[#9ca3af] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* 验证内容 */}
        <div className="mb-6">
          {captchaType === 'rotate' && (
            <div className="space-y-4">
              <p className="text-[#9ca3af] text-sm font-medium">旋转图片到虚线圆圈的目标角度</p>

              {/* 旋转展示区域 */}
              <div className="relative bg-[#23272f] rounded-xl p-8 flex items-center justify-center shadow-inner">
                {/* 目标角度指示器 - 更明显的虚线圆 */}
                <div
                  className="absolute w-44 h-44 rounded-full border-4 border-dashed border-blue-400"
                  style={{ transform: `rotate(${targetRotation}deg)` }}
                >
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-blue-500 rounded-full shadow-md" />
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-8 text-xs font-bold text-blue-400 bg-blue-500/15 px-2 py-1 rounded">
                    目标 {targetRotation}°
                  </div>
                </div>

                {/* 旋转的图片 */}
                <div
                  className="w-32 h-32 bg-gradient-to-br from-blue-400 to-purple-500 rounded-xl flex items-center justify-center transition-transform duration-100 shadow-lg relative"
                  style={{ transform: `rotate(${rotation}deg)` }}
                >
                  <span className="text-white text-5xl">🎯</span>
                  {/* 当前角度指示器 */}
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#181b22] rounded-full shadow-sm" />
                </div>
              </div>

              {/* 角度滑块 */}
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={rotation}
                    onChange={handleRotateChange}
                    className="w-full h-4 bg-[#2d323c] rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  {/* 目标位置标记 */}
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-blue-400/50"
                    style={{ left: `${(targetRotation / 360) * 100}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-[#9ca3af] font-medium">
                  <span>0°</span>
                  <span>90°</span>
                  <span>180°</span>
                  <span>270°</span>
                  <span>360°</span>
                </div>
              </div>

              {/* 角度提示 */}
              <div className="lg-soft rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-[#9ca3af]">
                    当前角度: <strong className="text-blue-400">{rotation}°</strong>
                  </span>
                  <span className="text-[#9ca3af]">
                    目标角度: <strong className="text-blue-400">{targetRotation}°</strong>
                  </span>
                </div>
                <div className="text-center text-sm pt-1">
                  {Math.abs(rotation - targetRotation) <= 30 ? (
                    <span className="text-green-400 font-medium text-base">✓ 角度已对准，可以提交！</span>
                  ) : (
                    <span className="text-[#9ca3af] flex items-center justify-center gap-2">
                      <span className={rotation < targetRotation ? 'text-blue-500' : 'text-purple-500'}>
                        {rotation < targetRotation ? '→ 顺时针旋转' : '← 逆时针旋转'}
                      </span>
                      <span className="text-xs text-[#6b7280]">(差值: {Math.min(Math.abs(rotation - targetRotation), 360 - Math.abs(rotation - targetRotation))}°)</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {captchaType === 'slide' && (
            <div className="space-y-4">
              <p className="text-[#9ca3af] text-sm font-medium">拖动滑块到黄色目标位置</p>

              {/* 滑块区域 */}
              <div className="relative">
                {/* 显示目标位置的提示 */}
                <div className="relative h-36 bg-gradient-to-r from-blue-400 to-purple-500 rounded-lg overflow-hidden shadow-inner">
                  {/* 目标位置标记 - 更明显的视觉提示 */}
                  <div
                    className="absolute top-0 bottom-0 w-3 bg-yellow-400"
                    style={{ left: `${targetPosition}px` }}
                  >
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-6 border-r-6 border-t-8 border-l-transparent border-r-transparent border-t-yellow-600" />
                    <div className="absolute top-8 left-1/2 -translate-x-1/2 text-xs font-bold text-yellow-200 bg-yellow-400/90 px-1 rounded">目标</div>
                  </div>

                  {/* 当前拖动的拼图块 */}
                  <div
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 bg-[#181b22] rounded-lg shadow-lg flex items-center justify-center transition-all"
                    style={{ transform: `translateX(${dragX - 150}px)` }}
                  >
                    <span className="text-3xl">🔐</span>
                  </div>

                  {/* 遮罩效果 */}
                  <div
                    className="absolute right-0 top-0 bottom-0 bg-gray-900/20 transition-all"
                    style={{ width: `${300 - dragX}px` }}
                  />
                </div>

                {/* 自定义滑块轨道 */}
                <div
                  ref={slideRef}
                  className="mt-4 h-12 bg-[#2d323c] rounded-lg relative cursor-grab active:cursor-grabbing select-none shadow-inner overflow-hidden"
                  onMouseDown={handleSlideStart}
                  onMouseMove={handleSlideMove}
                  onMouseUp={handleSlideEnd}
                  onMouseLeave={handleSlideEnd}
                  onTouchStart={handleSlideStart}
                  onTouchMove={handleSlideMove}
                  onTouchEnd={handleSlideEnd}
                >
                  {/* 轨道背景 */}
                  <div className="absolute inset-0 bg-[#2d323c] rounded-lg" />

                  {/* 目标位置标记 - 轨道上的黄色条 */}
                  <div
                    className="absolute top-0 bottom-0 w-4 bg-yellow-400/70"
                    style={{ left: `${targetPosition}px` }}
                  >
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 bg-yellow-600 rounded-full" />
                  </div>

                  {/* 进度条 */}
                  <div
                    className="absolute top-0 bottom-0 left-0 bg-blue-500/40 transition-all"
                    style={{ width: `${dragX}px` }}
                  />

                  {/* 拖动滑块 */}
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 w-12 h-12 rounded-full shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing transition-all ${isDragging ? 'bg-blue-600 scale-110' : 'bg-blue-500 hover:bg-blue-600'}`}
                    style={{ left: `${dragX}px` }}
                  >
                    <span className="text-white font-bold text-lg">→</span>
                  </div>
                </div>

                {/* 位置提示 */}
                <div className="flex justify-between text-xs text-[#9ca3af] mt-2">
                  <span className="font-medium">起点</span>
                  <span className="font-medium">中间</span>
                  <span className="font-medium">终点</span>
                </div>

                {/* 实时位置显示 - 更清晰的反馈 */}
                <div className="text-center mt-3 p-3 bg-[#0f1117] rounded-lg border border-[#2d323c]">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-[#9ca3af]">
                      拖动位置: <strong className="text-blue-400">{Math.round(dragX)}</strong>
                    </span>
                    <span className="text-sm text-[#9ca3af]">
                      目标位置: <strong className="text-yellow-400">{targetPosition}</strong>
                    </span>
                  </div>
                  <div className="text-sm">
                    {Math.abs(dragX - targetPosition) <= 20 ? (
                      <span className="text-green-400 font-medium flex items-center justify-center gap-1">
                        ✓ 位置正确，可以提交！
                      </span>
                    ) : (
                      <span className="text-[#9ca3af] flex items-center justify-center gap-1">
                        <span className={dragX < targetPosition ? 'text-blue-500' : 'text-purple-500'}>
                          {dragX < targetPosition ? '→ 继续向右拖动' : '← 向左回调一点'}
                        </span>
                        <span className="text-xs text-[#6b7280]">(距离: {Math.round(Math.abs(dragX - targetPosition))})</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {captchaType === 'click' && (
            <div className="space-y-4">
              <p className="text-[#9ca3af] text-sm font-medium">按顺序点击所有彩色圆圈</p>
              <div className="bg-blue-500/10 rounded-lg p-3 border border-blue-500/25">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-[#9ca3af]">
                    需要点击: <strong className="text-blue-400">{targetShapes.length}</strong> 个
                  </span>
                  <span className="text-[#9ca3af]">
                    已点击: <strong className="text-green-400">{clickPoints.length}</strong> 个
                  </span>
                </div>
                {clickPoints.length > 0 && clickPoints.length < targetShapes.length && (
                  <p className="text-xs text-[#9ca3af] mt-1 text-center">
                    继续点击剩余 {targetShapes.length - clickPoints.length} 个圆圈
                  </p>
                )}
              </div>
              <div className="relative flex justify-center">
                <canvas
                  ref={canvasRef}
                  width={300}
                  height={300}
                  onClick={handleCanvasClick}
                  className="border-2 border-[#2d323c] rounded-xl cursor-pointer shadow-md hover:border-blue-400 transition-colors"
                  style={{ maxWidth: '300px', aspectRatio: '1', touchAction: 'none' }}
                />
                {/* 加载提示 */}
                {targetShapes.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#23272f] rounded-xl">
                    <span className="text-[#9ca3af]">加载中...</span>
                  </div>
                )}
              </div>
              <p className="text-xs text-[#6b7280] text-center">提示：圆圈已按序号标记，请按顺序点击</p>
            </div>
          )}

          {captchaType === 'math' && (
            <div className="space-y-4">
              <p className="text-[#9ca3af] text-sm font-medium">计算以下算式的结果</p>
              <div
                className="rounded-xl p-8 text-center shadow-lg"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #8B5CF6)' }}
              >
                <span className="text-white text-5xl font-bold drop-shadow-md">
                  {mathQuestion || '加载中...'}
                </span>
              </div>
              <div className="space-y-2">
                <input
                  type="number"
                  value={mathAnswer}
                  onChange={(e) => setMathAnswer(e.target.value)}
                  placeholder="在此输入答案"
                  className="w-full px-4 py-4 border-2 border-[#2d323c] rounded-xl focus:border-blue-500 focus:outline-none text-lg text-center transition-colors font-semibold"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleSubmit();
                    }
                  }}
                  autoFocus
                />
                {/* 实时验证提示 */}
                {mathAnswer && mathAnswer.trim() !== '' && (
                  <div className="text-center text-sm py-2">
                    {isNaN(parseInt(mathAnswer.trim())) ? (
                      <span className="text-red-500 font-medium">⚠️ 请输入有效的数字</span>
                    ) : parseInt(mathAnswer.trim()) === correctAnswer ? (
                      <span className="text-green-400 font-medium">✓ 答案正确，可以提交！</span>
                    ) : (
                      <span className="text-[#9ca3af]">已输入: <strong>{mathAnswer}</strong></span>
                    )}
                  </div>
                )}
              </div>
              <p className="text-xs text-[#6b7280] text-center">提示：输入答案后按 Enter 键或点击提交按钮</p>
            </div>
          )}
        </div>

        {/* 状态提示 */}
        {captchaState === 'success' && (
          <div className="mb-4 p-3 bg-green-500/15 text-green-300 rounded-lg text-center font-medium">
            ✓ 验证通过
          </div>
        )}
        {captchaState === 'failed' && (
          <div className="mb-4 p-3 bg-red-500/15 text-red-300 rounded-lg text-center font-medium">
            ✗ 验证失败，剩余尝试次数：{3 - attempts - 1}
          </div>
        )}

        {/* 按钮 */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-[#23272f] text-[#e5e7eb] rounded-lg hover:bg-[#2d323c] transition-colors font-medium"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={captchaState === 'loading'}
            className="flex-1 px-4 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium disabled:opacity-50"
          >
            {captchaState === 'loading' ? '验证中...' : '提交'}
          </button>
        </div>

        {/* 尝试次数 */}
        <p className="text-center text-sm text-[#6b7280] mt-4">
          剩余尝试次数: {3 - attempts} / 3
        </p>
      </div>
    </div>
  );
}
