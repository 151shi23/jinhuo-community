# 新春主题功能说明

## 功能概述

新春主题功能为商城系统添加了春节倒计时和主题切换能力。当倒计时归零时，系统会自动切换到新春主题风格，持续7天后恢复默认主题。

## 核心功能

### 1. 新春倒计时

- **位置**: 商城页面顶部横幅
- **显示内容**:
  - 倒计时：距离春节还有 X天 X时 X分 X秒
  - 装饰：灯笼图标、烟花图标
  - 颜色：红色到橙色的渐变背景

### 2. 主题切换

- **触发条件**: 倒计时归零时自动触发
- **持续时间**: 7天（604800000毫秒）
- **存储方式**: localStorage（`newYearStartDate`）
- **主题特点**:
  - 中国红配色（#D32F2F）
  - 金色点缀（#FFC107）
  - 浅黄色背景（#FFF8E1）
  - 春节装饰元素

### 3. 新春主题样式

#### 配色方案
- 主色调: #D32F2F (中国红)
- 次色调: #FFC107 (金色)
- 强调色: #FF5722 (橙红色)
- 背景色: #FFF8E1 (浅黄)
- 文字色: #21212 (深灰)

#### CSS 类名
- `.newyear-theme`: 主题容器
- `.newyear-gradient-red`: 红色渐变背景
- `.newyear-gradient-gold`: 金色渐变背景
- `.newyear-border`: 红色边框
- `.newyear-btn-primary`: 主题主按钮
- `.newyear-btn-secondary`: 主题次按钮
- `.newyear-card`: 主题卡片
- `.newyear-lantern`: 灯笼动画
- `.newyear-firework`: 烟花动画
- `.newyear-coin`: 金币动画

## 文件结构

```
src/
├── lib/
│   └── newyear-theme.ts          # 新春主题配置和工具函数
├── components/
│   └── newyear-countdown.tsx     # 倒计时横幅组件
├── app/
│   ├── store/
│   │   └── page.tsx              # 商城页面（集成主题）
│   └── globals.css               # 全局样式（包含新春主题CSS）
```

## 核心函数

### `getNewYearThemeConfig()`
获取当前新春主题配置。

**返回值**:
```typescript
{
  isActive: boolean;      // 主题是否激活
  startDate: Date | null; // 开始时间
  endDate: Date | null;   // 结束时间
  colors: { ... };        // 颜色配置
  decorations: { ... };   // 装饰配置
}
```

### `getNewYearCountdown()`
计算距离春节的倒计时。

**返回值**:
```typescript
{
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isReached: boolean;    // 是否已到达
}
```

### `formatCountdown(countdown)`
格式化倒计时显示为可读字符串。

**示例输出**: `"3天05时30分20秒"`

### `startNewYearTheme()`
启动新春主题，将开始时间保存到localStorage。

## 配置项

### 春节日期设置
在 `src/lib/newyear-theme.ts` 中修改:
```typescript
export const NEW_YEAR_TARGET_DATE = new Date('2026-02-17T00:00:00+08:00');
```

### 主题持续时间
```typescript
export const NEW_YEAR_THEME_DURATION = 7 * 24 * 60 * 60 * 1000; // 7天
```

## 使用方式

### 1. 在页面中添加倒计时横幅

```tsx
import NewYearCountdown from '@/components/newyear-countdown';

function MyPage() {
  return (
    <div>
      <NewYearCountdown />
      {/* 其他内容 */}
    </div>
  );
}
```

### 2. 应用新春主题样式

```tsx
import { getNewYearThemeConfig } from '@/lib/newyear-theme';

function MyComponent() {
  const themeConfig = getNewYearThemeConfig();

  return (
    <div
      className="card"
      style={{
        backgroundColor: themeConfig.isActive ? themeConfig.colors.background : '#FFFFFF',
        borderColor: themeConfig.isActive ? themeConfig.colors.primary : '#E5E7EB',
      }}
    >
      {/* 内容 */}
    </div>
  );
}
```

### 3. 手动触发新春主题（用于测试）

```tsx
import { startNewYearTheme } from '@/lib/newyear-theme';

// 在控制台执行
startNewYearTheme();
// 刷新页面即可看到新春主题
```

## 开发建议

### 1. 测试新春主题
```javascript
// 在浏览器控制台执行
localStorage.setItem('newYearStartDate', new Date().toISOString());
location.reload();
```

### 2. 清除新春主题
```javascript
// 在浏览器控制台执行
localStorage.removeItem('newYearStartDate');
location.reload();
```

### 3. 查看当前主题状态
```javascript
// 在浏览器控制台执行
console.log(JSON.parse(localStorage.getItem('newYearStartDate')));
```

## 动画效果

### 灯笼摇摆动画
```css
.newyear-lantern {
  animation: lantern-swing 3s ease-in-out infinite;
}
```

### 烟花绽放动画
```css
.newyear-firework {
  animation: firework-burst 2s ease-out infinite;
}
```

### 金币闪光动画
```css
.newyear-coin {
  animation: coin-shine 2s ease-in-out infinite;
}
```

## 注意事项

1. **时间准确性**: 春节日期需要根据实际农历年份调整
2. **浏览器兼容**: 使用localStorage存储主题状态，清除缓存会丢失主题
3. **性能优化**: 倒计时每秒更新一次，使用`setInterval`并正确清理
4. **响应式设计**: 所有样式都支持移动端响应式布局

## 扩展功能建议

1. **新春活动**: 可以在主题期间添加限时活动
2. **福袋奖励**: 结合新春主题发放福袋或红包
3. **春联互动**: 允许用户自定义春联内容
4. **烟花效果**: 在关键操作时触发烟花特效
5. **多主题支持**: 扩展支持其他节日主题（如中秋、国庆等）

## 版本历史

- **v1.0.0** (2026-01-24)
  - 初始版本
  - 实现新春倒计时功能
  - 实现主题切换功能
  - 添加新春主题CSS样式
