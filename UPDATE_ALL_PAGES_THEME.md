# 所有页面新春主题更新指南

由于页面较多，这里提供手动修改的模板。每个页面都需要进行以下修改：

## 时间API校准功能

新春倒计时现已集成时间API校准，使用 `https://your-time-api.com/api/time/time.php?type=json` 获取准确的服务器时间。

### 实现原理
- 组件初始化时获取服务器时间
- 计算本地时间与服务器时间的偏移量
- 使用校准后的时间计算倒计时
- API失败时自动回退到本地时间

### 错误处理
由于该API的SSL证书已过期，浏览器中可能会遇到连接错误，但系统会自动回退到本地时间，不影响正常使用。

详细说明请参考：[docs/time-api-usage.md](docs/time-api-usage.md)

## 1. 导入依赖
```typescript
import ThemeProvider from '@/components/theme-provider';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
```

## 2. 添加主题状态
在组件开头（其他useState之后）添加：
```typescript
const [themeConfig, setThemeConfig] = useState(getNewYearThemeConfig());
```

## 3. 包裹返回内容
用 `ThemeProvider` 包裹主要的返回内容：
```typescript
return (
  <ThemeProvider showCountdown={true}>
    {/* 原有的内容 */}
  </ThemeProvider>
);
```

## 4. 应用主题样式
在需要的地方根据 `themeConfig.isActive` 应用主题样式：

### 背景色
```typescript
style={{
  backgroundColor: themeConfig.isActive ? themeConfig.colors.background : '#F9FAFB'
}}
```

### 文字颜色
```typescript
className={`${themeConfig.isActive ? 'text-red-700' : 'text-gray-900'}`}
```

### 边框颜色
```typescript
className={`${themeConfig.isActive ? 'border-red-300' : 'border-gray-200'}`}
```

### 添加emoji
```typescript
{themeConfig.isActive ? '🏮 标题' : '标题'}
```

## 5. 特定页面修改

### 已完成的页面
- ✅ src/app/store/page.tsx
- ✅ src/app/admin/page.tsx

### 需要修改的页面
- ⏳ src/app/leaderboard/page.tsx
- ⏳ src/app/tasks/page.tsx
- ⏳ src/app/news/page.tsx
- ⏳ src/app/news/[id]/page.tsx
- ⏳ src/app/ban-leaderboard/page.tsx

### 不需要修改的页面
- ❌ srcapp/page.tsx (登录页面，暂不应用主题)
- ❌ src/app/auth/bind-email/page.tsx (绑定页面)
- ❌ src/app/auth/callback/*/page.tsx (回调页面)
- ❌ src/app/third-party/page.tsx (第三方登录页面)

## 6. 测试方法
激活主题后访问各个页面：
```javascript
localStorage.setItem('newYearStartDate', new Date().toISOString());
location.reload();
```

检查每个页面是否显示：
- ✅ 新春倒计时横幅
- ✅ 灯笼装饰
- ✅ 烟花动画
- ✅ 金币装饰
- ✅ 飘落花瓣
- ✅ 红色/金色主题配色
- ✅ 按钮和卡片主题化
