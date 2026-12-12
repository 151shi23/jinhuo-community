# DESIGN.md

## 气质与意象 — "烬火社区"
- 深夜工作室的沉稳感，像一间灯光柔和的独立游戏工作室：深色背景、琥珀色点缀、代码与创意交织
- 内容优先，装饰克制；暗色承载内容，亮色引导视线
- 拒绝"AI味"：不用渐变彩虹色、不用大面积 pastel 背景、不用过度圆角和阴影堆叠

## 配色方案 — 深色主题

### 主色调
- 页面底色：`#0f1117` — 深邃夜空，近乎纯黑
- 卡片/面板底色：`#181b22` — 深灰蓝，承载内容
- 悬停/激活底色：`#1a1f2b` — 微亮，交互反馈
- 边框/分割线：`#23272f` — 极轻，不抢视线
- 次级边框：`#2d323c` — 稍亮，用于输入框等

### 文字层级
- 一级文字（标题/重点）：`#f9fafb` — 近白
- 二级文字（正文）：`#e5e7eb` — 浅灰
- 三级文字（辅助说明）：`#9ca3af` — 中灰
- 四级文字（时间戳/最弱）：`#6b7280` — 暗灰

### 强调色
- 主强调（按钮/链接/高亮）：`#f59e0b` — 琥珀金，温暖有力
- 主强调悬停：`#d97706` — 深琥珀
- 次强调（标签/徽章）：`#fbbf24` — 亮金
- 成功/在线：`#22c55e` — 翠绿
- 错误/警告：`#ef4444` — 红色

### 标签/徽章色
- 普通分类：bg-[#23272f] text-[#9ca3af]
- 置顶：bg-amber-500/20 text-amber-400
- 精选：bg-amber-500/10 text-amber-300
- 管理员：bg-amber-500 text-[#0f1117]
- 频道名：bg-[#23272f] text-[#9ca3af]

### 禁止色
- 禁止大面积白色背景
- 禁止 purple-50/purple-600 用于 AI 总结、话题标签
- 禁止 pink-500 用于打赏按钮
- 禁止大面积 bg-gradient-to-br from-xxx to-yyy 渐变（除登录页外）

## 字体排版
- 字体族：Geist Sans（已内置），回退系统字体
- 标题：font-bold，不用 font-extrabold
- 正文：text-sm（14px），行高 leading-relaxed
- 辅助文字：text-xs（12px）
- 间距节奏：4px 为基础单位

## 圆角与阴影
- 卡片圆角：rounded-xl（12px）
- 按钮圆角：rounded-lg（8px）
- 标签圆角：rounded-full（全圆角）
- 阴影：shadow-lg shadow-black/20 为主，不用过亮阴影

## 动效与交互
- 过渡：transition-colors / transition-all，duration 150-200ms
- 悬停：hover:bg-[#1a1f2b] 或 hover:text-white
- 入场动画：opacity + translateY，不用 blur 模糊入场

## 设计禁忌
- 不要用 emoji 作为功能图标（使用 SVG 图标）
- 不要在同一页面使用超过 2 种语义色
- 不要在按钮上使用渐变（除特殊 CTA 外）
- 不要给卡片加多层阴影

## 登录/注册页面 — "门廊"

### 设计理念
- 意象锚点：推开一扇老式木门，门廊里暖光亮着——"门廊"是从外部世界进入社区的过渡空间
- 左右分栏深色极简风格，左侧氛围背景图，右侧登录表单

### 布局
- 全屏沉浸式背景：深灰底色 + 极细网格纹理
- 居中容器：max-w-[1100px]，圆角深色容器
- 左侧：真实氛围背景图 + 品牌文案
- 右侧：深色登录表单区

### 交互细节
- 登录/注册切换：文字链接切换
- 输入框：深色背景 + 底部线条，focus 时线条高亮
- 提交按钮：圆形发光按钮 + 箭头
- 第三方登录：微信/QQ/Apple 圆形图标按钮

## 中考主题 — "破晓" (6月9日~6月28日自动启用)

### 设计理念
- 意象锚点：黎明前最后一刻的天际线——深邃靛蓝渐变为温暖琥珀
- 核心情绪：沉静的自信、温柔的期许

### 配色方案
- 主渐变：深靛蓝 `#1e3a5f` → 暮光蓝 `#3b6fa0` → 琥珀金 `#f59e0b`
- 点缀色：暖珊瑚 `#fb7185`（极少量）

## 液态玻璃设计系统 — "烬火玻璃"（全站手动适配）

### 设计理念
- 意象锚点：深夜工作室里一块厚实的实心玻璃镇纸——灯光穿过玻璃边缘时发生折射与色散，表面映出环境光斑
- 玻璃不是"半透明灰底"，而是完整光学系统：折射（SVG displacement）+ 镜面高光（多层 box-shadow）+ 环境光晕（aurora orbs）

### 光学实现（三层结构，缺一不可）
1. **折射滤镜**：`src/components/LiquidGlassFilter.tsx` 全局挂载两组 SVG 滤镜
   - `#liquid-glass-refraction`：feTurbulence + feDisplacementMap，边缘折射扭曲
   - `#liquid-glass-refraction-strong`：强折射，用于模态框
   - CSS 中 backdrop-filter: url(#liquid-glass-refraction) blur(18px) saturate(160%)，滤镜 ID 必须与 SVG id 完全一致
2. **镜面高光**：每个玻璃类带 4 层 box-shadow（内上高光 rgba(255,255,255,0.12) / 内下暗边 rgba(0,0,0,0.4) / 外环境 shadow-lg shadow-black/20 / 边缘 1px 亮线 rgba(255,255,255,0.07)）
3. **环境光场**：主内容区 `.lg-ambient` 底层固定光晕 + 三个 `.lg-orb-1/2/3` 光球（琥珀主光/冷调副光/微弱暖光，26~38s 漂移动画）+ `.lg-vignette` 暗角，让玻璃"有东西可折射"

### 玻璃类清单（globals.css）
| 类名 | 用途 |
|------|------|
| .lg / .lg-soft / .lg-strong | 基础玻璃（强/弱三级） |
| .lg-card / .lg-hover | 卡片容器（+悬停反馈） |
| .lg-topbar | 粘性顶栏 |
| .lg-sidebar | 桌面侧边栏 |
| .lg-bottomnav (+ .lg-bottomnav-raised) | 移动底部导航（滚动凸起态） |
| .lg-input / .lg-pill | 输入框 / 分类筛选胶囊 |
| .lg-modal | 模态框（强折射） |
| .lg-btn / .lg-icon-btn / .lg-accent | 按钮（琥珀主 CTA 用 .lg-accent） |
| .lg-accent-bubble | 聊天气泡（自己发送） |
| .lg-code | 代码块 |

### 使用规则
- 禁止再手写 bg-[#181b22]/bg-[#0f1117] 面板——统一替换为对应玻璃类
- 语义 tint 统一为 color-500/10 背景 + color-300/400 文字（如 bg-red-500/10 text-red-300），禁止 color-50 亮色底
- 玻璃是"内容承载层"，文字对比度优先：玻璃底上正文用 #e5e7eb，辅助 #9ca3af
- 桌面端玻璃层次更强（sidebar/topbar/orbs 常驻），移动端保持轻薄（bottomnav + topbar）

## 签到激活码页面（/checkin-codes）

### 设计要点
- 激活码本体展示：font-mono 等宽 + tracking-wider，可选中文本（select-all），突出"凭证感"
- 新码强调：bg-amber-500/10 + border-amber-500/20 容器，琥珀金承载"奖励"语义
- 状态徽章：可用=emerald tint、使用中=amber tint、已核销=中性灰 #23272f 底
- 签到 CTA：琥珀主按钮（bg-amber-500），已签到态降级为 #23272f 灰底禁用
- 行内复制按钮：w-8 h-8 圆角图标钮，复制成功切换 CheckIcon 1.5s 反馈

