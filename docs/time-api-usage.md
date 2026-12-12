# 时间API校准功能说明

## 功能概述
新春倒计时组件现已集成时间API校准功能，使用 `https://api.xiaole.work/api/time/time.php?type=json` 获取准确的北京时间，确保所有用户看到统一的倒计时。

## API返回格式
```json
{
  "code": 200,
  "time": "2026-01-28 23:19:58",
  "timestamp": 1769613598
}
```

## 实现原理

### 1. 初始化阶段
- 组件加载时，自动调用时间API获取服务器时间
- 计算本地时间与服务器时间的偏移量（timeOffset）
- 存储偏移量用于后续时间校准

### 2. 时间校准算法
```typescript
const getCorrectedTime = () => {
  const localTime = new Date();
  return new Date(localTime.getTime() + timeOffsetRef.current);
};
```

### 3. 倒计时计算
- 使用校准后的当前时间与春节目标时间计算差值
- 每秒更新一次倒计时显示

## 错误处理

### API失败情况
由于该API的SSL证书已过期，浏览器中可能会遇到以下情况：
1. **网络错误**：API调用失败
2. **SSL错误**：证书过期导致连接中断

### 后备机制
```typescript
try {
  const response = await fetch(TIME_API_URL);
  // ... 处理服务器时间
} catch (error) {
  console.warn('获取服务器时间失败，使用本地时间:', error);
}
// 返回本地时间作为后备
return new Date();
```

当API失败时，系统会自动回退到使用本地时间，确保倒计时功能不会中断。

## 使用示例

### 查看时间校准状态
在浏览器控制台中可以看到：
- 时间校准成功：`时间校准成功，偏移量: xxx ms`
- API失败：`获取服务器时间失败，使用本地时间: Error...`

### 测试手动激活新春主题
```javascript
localStorage.setItem('newYearStartDate', new Date().toISOString());
location.reload();
```

### 查看当前倒计时状态
倒计时显示在页面顶部的红色横幅中，格式为：
```
距离春节还有 XX天 XX时 XX分 XX秒
```

## 配置说明

### 修改时间API地址
编辑 `src/lib/newyear-theme.ts`：
```typescript
export const TIME_API_URL = 'https://your-time-api.com/time';
```

### 修改春节日期
```typescript
export const NEW_YEAR_TARGET_DATE = new Date('2026-02-17T00:00:00+08:00');
```

### 修改主题持续时间
```typescript
export const NEW_YEAR_THEME_DURATION = 7 * 24 * 60 * 60 * 1000; // 7天
```

## 注意事项

1. **SSL证书问题**：当前使用的API证书已过期，在浏览器中可能会调用失败，但系统会自动回退到本地时间，不影响正常使用。

2. **时间同步精度**：时间校准仅在组件初始化时执行一次，如果用户长时间停留在页面（超过1天），可能会有微小的时间偏差。建议定期刷新页面以获取最新校准。

3. **跨域限制**：如果需要更换其他时间API，请确保支持CORS（跨域资源共享）。

4. **离线使用**：即使网络不可用或API失败，倒计时功能仍然可以正常工作（使用本地时间）。

## 技术细节

### 时间偏移计算
```
偏移量 = 服务器时间 - 本地时间
校准时间 = 本地时间 + 偏移量
```

例如：
- 本地时间：2026-01-28 23:00:00
- 服务器时间：2026-01-28 23:05:00
- 偏移量：+5分钟（300000毫秒）
- 后续每次计算都会自动加上这5分钟的偏移

### 性能优化
- 时间API仅在组件挂载时调用一次
- 后续倒计时计算使用本地时间+偏移量，无需重复调用API
- 每秒更新一次UI，避免过度渲染
