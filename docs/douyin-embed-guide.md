# 抖音内嵌视频配置说明

## 官方embed URL格式

抖音开放平台提供的标准内嵌视频格式：

```
https://open.douyin.com/player/video?vid={视频ID}&autoplay=0
```

### 参数说明
- `vid`: 视频ID（必需）
- `autoplay`: 是否自动播放（0=否，1=是）

## 当前配置

### 抖音春晚
- **embed URL**: `https://open.douyin.com/player/video?vid=7364265076712312127&autoplay=0`
- **视频ID**: 7364265076712312127
- **视频标题**: Kubernetes 架构 CKA 认证的 Kubernetes 架构
- **自动播放**: 关闭（需要用户点击播放）

### 配置代码
```typescript
{
  id: 'douyin',
  name: '抖音春晚',
  icon: '🎵',
  embedUrl: 'https://open.douyin.com/player/video?vid=7364265076712312127&autoplay=0',
}
```

## iframe标准格式

抖音官方提供的标准iframe代码：

```html
<iframe
  width="1920"
  height="1080"
  frameborder="0"
  src="https://open.douyin.com/player/video?vid=7364265076712312127&autoplay=0"
  referrerpolicy="unsafe-url"
  allowfullscreen
></iframe>
```

### iframe属性说明
| 属性 | 值 | 说明 |
|------|-----|------|
| `width` | 1920 | 宽度（像素） |
| `height` | 1080 | 高度（像素） |
| `frameborder` | 0 | 边框（0=无边框） |
| `src` | embed URL | 视频地址 |
| `referrerpolicy` | unsafe-url | 引用策略 |
| `allowfullscreen` | - | 允许全屏 |

## 当前实现

在 `src/components/spring-festival-live-modal.tsx` 中的实现：

```typescript
<iframe
  key={currentSource.id}
  src={currentSource.embedUrl}
  className="w-full h-full"
  frameBorder="0"
  allowFullScreen
  allow="autoplay; fullscreen; picture-in-picture"
  referrerPolicy="unsafe-url"
  title={currentSource.name}
/>
```

**说明**:
- 使用响应式宽度（`w-full h-full`）
- 添加 `frameBorder="0"` 去除边框
- 添加 `referrerPolicy="unsafe-url"` 匹配官方格式
- 支持全屏播放

## 更换视频

### 方法1: 修改视频ID

编辑 `src/components/spring-festival-live-modal.tsx`，修改 `vid` 参数：

```typescript
{
  id: 'douyin',
  name: '抖音春晚',
  icon: '🎵',
  // 修改 vid 参数为新的视频ID
  embedUrl: 'https://open.douyin.com/player/video?vid=新视频ID&autoplay=0',
}
```

### 方法2: 获取视频ID

1. 访问抖音视频页面
2. 复制视频链接（如：https://www.douyin.com/video/7364265076712312127）
3. 提取视频ID（URL末尾的数字）：`7364265076712312127`
4. 拼接embed URL：`https://open.douyin.com/player/video?vid=7364265076712312127&autoplay=0`

## 启用自动播放

如需启用视频自动播放，修改 `autoplay` 参数：

```typescript
{
  id: 'douyin',
  name: '抖音春晚',
  icon: '🎵',
  embedUrl: 'https://open.douyin.com/player/video?vid=7364265076712312127&autoplay=1',
}
```

**注意**:
- 现代浏览器可能阻止带声音的视频自动播放
- 建议保持 `autoplay=0` 让用户手动点击播放

## embed URL 对比

### 官方格式（推荐）
```
https://open.douyin.com/player/video?vid=7364265076712312127&autoplay=0
```

**优点**:
- ✅ 抖音开放平台官方格式
- ✅ 稳定可靠
- ✅ 标准化
- ✅ 支持所有抖音视频

### 备用格式1: 播放器页面
```
https://www.douyin.com/player/7364265076712312127
```

**缺点**:
- ⚠️ 非官方embed格式
- ⚠️ 可能存在兼容性问题

### 备用格式2: 视频详情页
```
https://www.douyin.com/video/7364265076712312127
```

**缺点**:
- ⚠️ 完整页面，不适合iframe嵌入
- ⚠️ 可能包含不必要的元素

## 测试

### 测试步骤

1. **激活新春主题**
   ```javascript
   localStorage.setItem('newYearStartDate', new Date().toISOString());
   ```

2. **清除关闭记录**
   ```javascript
   localStorage.removeItem('springFestivalLiveClosed');
   ```

3. **刷新页面**
   ```javascript
   location.reload();
   ```

4. **访问商城首页**
   - 访问 `/store`
   - 查看春晚直播弹窗
   - 验证抖音视频正常加载

### 验证要点

- [ ] 弹窗自动弹出
- [ ] 视频播放器显示正常
- [ ] 视频可以播放（点击播放按钮）
- [ ] 全屏功能正常
- [ ] 无控制台错误

## 常见问题

### Q1: 视频显示为空白

**可能原因**:
1. 视频ID错误
2. 视频已被删除
3. 视频设为私密
4. iframe权限问题

**解决方案**:
1. 检查embed URL格式是否正确
2. 确认视频ID是否有效
3. 在抖音原地址验证视频是否存在
4. 查看浏览器控制台错误信息

### Q2: 视频无法播放

**可能原因**:
1. 浏览器阻止自动播放
2. 视频需要登录
3. 网络问题

**解决方案**:
1. 点击播放按钮手动播放
2. 检查网络连接
3. 尝试使用其他浏览器

### Q3: 全屏功能不可用

**可能原因**:
1. `allowFullScreen` 属性缺失
2. iframe权限不足

**解决方案**:
1. 确保iframe包含 `allowFullScreen` 属性
2. 检查 `allow` 属性是否包含 `fullscreen`

### Q4: 视频显示边框

**可能原因**:
1. `frameBorder` 属性未设置

**解决方案**:
```typescript
<iframe
  frameBorder="0"
  // ...其他属性
/>
```

## 配置B站直播

B站直播间embed格式：

```
https://live.bilibili.com/{房间号}
```

**配置示例**:
```typescript
{
  id: 'bilibili',
  name: 'B站春晚',
  icon: '📺',
  embedUrl: 'https://live.bilibili.com/123456',
}
```

## 最佳实践

### 1. 使用官方格式
始终使用 `https://open.douyin.com/player/video?vid={视频ID}` 格式

### 2. 禁用自动播放
保持 `autoplay=0`，避免浏览器阻止

### 3. 添加完整属性
确保iframe包含所有必要属性：
- `frameBorder="0"`
- `allowFullScreen`
- `referrerPolicy="unsafe-url"`

### 4. 使用响应式布局
使用CSS类实现响应式：
```typescript
className="w-full h-full"
```

### 5. 提供备用源
配置多个直播源，避免单点故障

## 监控与维护

### 定期检查
- 每周验证视频是否可用
- 检查是否有embed格式更新
- 监控用户反馈

### 更新流程
1. 获取新的视频ID
2. 更新配置文件
3. 测试新视频
4. 部署更新

### 备用方案
- 准备备用视频源
- 准备备用embed格式
- 记录常见错误和解决方案

---

**配置文件**: `src/components/spring-festival-live-modal.tsx`
**当前格式**: 官方开放平台格式
**最后更新**: 2026-01-28
