# 春晚直播弹窗配置说明

## 功能概述
新春主题商城首页集成了春晚直播弹窗功能，用户进入商城时会自动弹出春晚直播窗口，支持抖音源和B站源切换。

## 功能特性

### 1. 自动弹出
- ✅ 仅在新春主题激活时显示
- ✅ 用户首次进入商城时自动弹出
- ✅ 用户关闭后当天不再弹出（每天重置）
- ✅ 支持最小化和关闭操作

### 2. 多源切换
- 🎵 抖音春晚
- 📺 B站春晚
- 点击即可无缝切换直播源

### 3. 交互功能
- **最小化/恢复**: 收起弹窗，保留悬浮按钮快速恢复
- **关闭**: 关闭弹窗，当天不再显示
- **悬浮按钮**: 最小化后显示在右下角，点击快速恢复
- **拖动优化**: 最小化后的悬浮按钮带动画效果

## 配置直播源地址

### 修改直播源配置

编辑 `src/components/spring-festival-live-modal.tsx` 文件：

```typescript
const LIVE_SOURCES: LiveSource[] = [
  {
    id: 'douyin',
    name: '抖音春晚',
    icon: '🎵',
    // 替换为实际的抖音春晚直播地址
    embedUrl: 'https://www.douyin.com/aweme/v1/play/wm/7234567890/?ref=webapp&play_mode=1',
  },
  {
    id: 'bilibili',
    name: 'B站春晚',
    icon: '📺',
    // 替换为实际的B站春晚直播地址
    embedUrl: 'https://live.bilibili.com/12345678',
  },
];
```

### 获取直播源地址的方法

#### 抖音春晚
1. 访问抖音春晚直播间
2. 获取直播间链接（例如：https://www.douyin.com/user/xxx）
3. 使用抖音的嵌入式播放器地址

#### B站春晚
1. 访问B站春晚直播间（https://live.bilibili.com/房间号）
2. 直接使用直播间URL作为embedUrl

### iframe参数说明

```html
<iframe
  key={currentSource.id}
  src={currentSource.embedUrl}
  className="w-full h-full"
  allowFullScreen
  allow="autoplay; fullscreen; picture-in-picture"
  title={currentSource.name}
/>
```

- `allowFullScreen`: 允许全屏播放
- `allow`: 允许的播放功能
- `key`: 切换源时强制重新加载iframe

## 显示逻辑

### 自动弹出条件
```typescript
// 1. 新春主题已激活
if (!themeConfig.isActive) return;

// 2. 用户今天未关闭过弹窗
const hasClosed = localStorage.getItem('springFestivalLiveClosed');
if (!hasClosed || !isSameDay) {
  setIsOpen(true);
}
```

### 关闭记录
```typescript
// 记录关闭时间
localStorage.setItem('springFestivalLiveClosed', new Date().toISOString());
```

### 每日重置
系统会自动检测关闭日期，如果不是今天，会重新显示弹窗。

## 测试方法

### 手动激活新春主题
```javascript
// 1. 激活新春主题
localStorage.setItem('newYearStartDate', new Date().toISOString());

// 2. 清除关闭记录（重新显示弹窗）
localStorage.removeItem('springFestivalLiveClosed');

// 3. 刷新页面
location.reload();
```

### 测试弹窗功能
1. 点击"最小化"按钮：弹窗收缩，显示悬浮按钮
2. 点击悬浮按钮：恢复弹窗
3. 点击"关闭"按钮：关闭弹窗，当天不再显示
4. 切换直播源：点击不同源按钮切换播放

## 自定义配置

### 添加更多直播源

```typescript
const LIVE_SOURCES: LiveSource[] = [
  {
    id: 'douyin',
    name: '抖音春晚',
    icon: '🎵',
    embedUrl: 'https://...',
  },
  {
    id: 'bilibili',
    name: 'B站春晚',
    icon: '📺',
    embedUrl: 'https://...',
  },
  // 添加新源
  {
    id: 'weibo',
    name: '微博春晚',
    icon: '🎬',
    embedUrl: 'https://live.weibo.com/...',
  },
];
```

### 修改弹窗样式

#### 修改标题栏颜色
```typescript
className="bg-gradient-to-r from-red-600 via-red-500 to-orange-500"
```

#### 修改弹窗尺寸
```typescript
className={`w-full max-w-4xl`} // 最大宽度
```

#### 修改悬浮按钮样式
```typescript
className="fixed bottom-4 right-4 ... bg-gradient-to-r from-red-600 to-orange-500"
```

## 注意事项

### 1. 跨域问题
如果直播源不支持iframe嵌入，可能会遇到跨域错误。请确保：
- 直播源支持CORS
- 直播源允许iframe嵌入
- 使用正确的embed URL

### 2. 自动播放限制
现代浏览器会阻止带声音的视频自动播放。弹窗中的直播需要用户交互后才会播放。

### 3. 移动端适配
弹窗已适配移动端：
- 响应式宽度
- 触摸友好的按钮
- 适合手机屏幕的布局

### 4. 性能优化
- 使用React key强制iframe重新加载
- 最小化时停止渲染iframe（减少资源占用）
- localStorage缓存关闭状态

## 故障排查

### 弹窗不显示
```javascript
// 检查新春主题是否激活
console.log(localStorage.getItem('newYearStartDate'));

// 检查是否已关闭过
console.log(localStorage.getItem('springFestivalLiveClosed'));
```

### 视频无法播放
1. 检查embedUrl是否正确
2. 检查直播源是否支持iframe嵌入
3. 尝试切换其他直播源

### 样式异常
确保使用了Tailwind CSS 4，检查className是否正确。

## 界面预览

### 弹窗界面
```
┌─────────────────────────────────────┐
│ 🎊 春晚直播              ─ □ ✕    │
│ 辞旧迎新，共度佳节                  │
├─────────────────────────────────────┤
│ 选择直播源： [🎵 抖音春晚] [📺 B站]  │
├─────────────────────────────────────┤
│                                     │
│        [直播视频播放器]              │
│                                     │
├─────────────────────────────────────┤
│ 🎆 正在播放：抖音春晚               │
│ 如无法播放，请尝试切换直播源        │
└─────────────────────────────────────┘
```

### 最小化后界面
```
┌─────────────────────────────────────┐
│ 🎊 春晚直播              ─ □ ✕    │
├─────────────────────────────────────┤
│ 春晚直播正在播放                    │
│  [🎵 抖音春晚] [📺 B站春晚]         │
└─────────────────────────────────────┘

右下角悬浮按钮：
┌─────────────────────────┐
│ 🎊 春晚直播  ●          │
└─────────────────────────┘
```

## 未来优化建议

1. **直播源API化**: 将直播源配置移到后端API，方便动态更新
2. **直播状态检测**: 检测直播是否正在进行，显示相应的状态标识
3. **弹幕功能**: 集成弹幕系统，增强互动体验
4. **录制回放**: 直播结束后提供回放功能
5. **多语言支持**: 支持国际化，适配不同地区
