/**
 * 文档初始化数据 - 完整详细版本
 * 包含完整的论坛使用指南、火币系统、插件开发等文档
 */

interface DocSectionData {
  slug: string;
  name: string;
  description: string;
  docs: {
    slug: string;
    title: string;
    content: string;
  }[];
}

interface DocCategoryData {
  slug: string;
  name: string;
  description: string;
  icon: string;
  sections: DocSectionData[];
}

export const defaultDocs: DocCategoryData[] = [
  // ==================== 快速入门 ====================
  {
    slug: 'getting-started',
    name: '快速入门',
    description: '了解如何开始使用论坛',
    icon: 'book',
    sections: [
      {
        slug: 'welcome',
        name: '欢迎',
        description: '论坛介绍',
        docs: [
          {
            slug: 'about',
            title: '关于论坛',
            content: `# 关于论坛

欢迎来到我们的论坛社区！这是一个现代化的交流平台，致力于为用户提供优质的讨论和分享体验。

## 论坛特色

### 🎨 现代化界面
- 简洁美观的UI设计，支持明暗主题切换
- 响应式布局，完美适配手机、平板、电脑
- 流畅的动画效果，提升使用体验
- 可自定义的主题皮肤

### 💰 火币系统
- 独特的虚拟货币系统，激励优质内容创作
- 多种获取途径：签到、发帖、互动、任务
- 丰富的消费场景：购买插件、打赏、兑换商品
- 公平的经济体系，拒绝通胀

### 🧩 插件系统
- 支持插件扩展，打造个性化体验
- 内置插件商店，海量插件任你选择
- 开放的插件API，开发者友好
- 安全的沙箱机制，保护用户安全

### 🛡️ AEGIS反作弊
- 智能反作弊系统，维护社区环境
- 实时检测异常行为，自动处理违规
- 公正的处罚机制，支持申诉
- 详细的行为记录，保障公平

### 📱 多端支持
- 完美支持手机、平板、电脑多端访问
- 移动端优先设计，随时随地上论坛
- 数据云端同步，无缝切换设备

## 快速开始

### 第一步：注册账号
1. 点击页面右上角的"注册"按钮
2. 填写用户名、邮箱和密码
3. 接收验证码完成验证
4. 设置个人资料和头像

### 第二步：完善资料
1. 进入"个人中心" → "设置"
2. 上传个性头像
3. 填写个人简介
4. 设置隐私选项

### 第三步：开始探索
1. 浏览首页精选内容
2. 关注感兴趣的板块
3. 点赞、评论喜欢的帖子
4. 发布你的第一篇帖子

## 社区准则

我们希望每一位用户都能遵守以下准则：

### ✅ 鼓励行为
- 尊重他人，文明发言
- 分享有价值的内容
- 积极参与讨论
- 帮助新手用户
- 举报违规内容

### ❌ 禁止行为
- 发布违法违规内容
- 恶意刷帖或灌水
- 人身攻击或骚扰
- 发布广告或垃圾信息
- 利用漏洞获利

## 联系我们

如有任何问题或建议，请通过以下方式联系我们：
- 在论坛内发帖反馈
- 联系管理员或版主
- 查看帮助中心获取更多帮助`
          }
        ]
      },
      {
        slug: 'register',
        name: '注册登录',
        description: '账号相关',
        docs: [
          {
            slug: 'signup',
            title: '注册账号',
            content: `# 注册账号

注册账号非常简单，只需几步即可完成。

## 注册步骤

### 1. 进入注册页面
点击页面右上角的"注册"按钮，进入注册页面。

### 2. 填写注册信息

| 字段 | 说明 | 要求 |
|------|------|------|
| 用户名 | 你的唯一标识 | 3-20个字符，仅支持字母、数字、下划线 |
| 邮箱 | 用于验证和找回密码 | 有效的邮箱地址 |
| 密码 | 账号密码 | 至少8个字符，包含字母和数字 |
| 验证码 | 邮箱验证 | 输入收到的6位验证码 |

### 3. 完成验证
1. 点击"发送验证码"按钮
2. 检查邮箱收件箱（如未收到，请检查垃圾邮件）
3. 输入收到的6位验证码
4. 点击"注册"完成

## 注意事项

### 🔒 账号安全
- 用户名注册后**不可修改**，请谨慎选择
- 邮箱地址需要真实有效，用于找回密码
- 密码请妥善保管，不要泄露给他人
- 建议开启两步验证，提升账号安全

### ⚠️ 常见问题

**Q: 收不到验证码怎么办？**
A: 请检查垃圾邮件文件夹，或等待1-2分钟后重新发送。如仍无法收到，请更换邮箱尝试。

**Q: 用户名可以修改吗？**
A: 用户名注册后不可修改，请在注册时仔细考虑。

**Q: 一个邮箱可以注册多个账号吗？**
A: 一个邮箱只能绑定一个账号。

**Q: 密码忘记了怎么办？**
A: 点击登录页的"忘记密码"，通过邮箱重置密码。`
          },
          {
            slug: 'login',
            title: '登录账号',
            content: `# 登录账号

## 登录方式

论坛支持多种登录方式：

### 账号密码登录

1. 输入注册时使用的用户名或邮箱
2. 输入密码
3. 点击"登录"按钮

### 第三方登录

支持以下第三方账号快捷登录：
- 微信登录
- QQ登录

首次使用第三方登录会自动创建账号。

### 扫码登录

1. 打开手机APP
2. 扫描页面上的二维码
3. 在手机上确认登录

## 忘记密码

如果您忘记了密码，可以通过以下步骤找回：

### 步骤1：进入找回页面
点击登录页面的"忘记密码"链接。

### 步骤2：验证身份
输入注册时使用的邮箱地址，点击"发送验证码"。

### 步骤3：设置新密码
输入收到的验证码，设置新密码。

### 步骤4：完成重置
密码重置成功后，使用新密码登录。

## 登录安全

### 🛡️ 安全建议
- 不要在公共电脑上保存密码
- 定期更换密码
- 开启两步验证
- 发现异常登录及时修改密码

### 🔐 两步验证
开启两步验证后，登录时需要输入手机验证码：
1. 进入"设置" → "安全设置"
2. 点击"开启两步验证"
3. 绑定手机号码
4. 每次登录时输入短信验证码

### 📱 登录设备管理
在"设置" → "设备管理"中可以：
- 查看所有已登录设备
- 移除可疑设备
- 查看登录记录`
          }
        ]
      }
    ]
  },
  
  // ==================== 用户指南 ====================
  {
    slug: 'user-guide',
    name: '用户指南',
    description: '详细的用户使用教程',
    icon: 'user',
    sections: [
      {
        slug: 'posts',
        name: '帖子管理',
        description: '发布和管理帖子',
        docs: [
          {
            slug: 'create-post',
            title: '发布帖子',
            content: `# 发布帖子

发布帖子是与社区分享内容的主要方式。

## 发布步骤

### 1. 进入发布页面
- 点击页面顶部或底部的"发布"按钮
- 或使用快捷键 \`Ctrl + N\`（电脑端）

### 2. 选择发布板块
选择适合的板块发布内容：

| 板块 | 适用内容 |
|------|----------|
| 模组 | Minecraft模组分享、讨论 |
| 技术 | 技术教程、问题求助 |
| 资源 | 资源分享、推荐 |
| 闲聊 | 日常闲聊、趣事分享 |
| 杂谈 | 综合讨论、观点分享 |
| 剪辑 | 视频剪辑作品 |
| 建模 | 3D建模作品 |
| 建筑 | Minecraft建筑作品 |
| 指令 | 命令方块教程 |
| 求助 | 问题求助 |

### 3. 填写帖子内容

**标题要求：**
- 简洁明了，能概括内容
- 5-50个字符
- 不要使用标题党或夸张用语

**正文格式：**
- 支持Markdown格式
- 可插入图片、链接
- 可使用代码块、列表等

### 4. 设置帖子选项

| 选项 | 说明 |
|------|------|
| 标签 | 选择相关标签，便于搜索 |
| 封面 | 设置帖子封面图片 |
| 可见性 | 公开/仅粉丝可见 |

### 5. 发布帖子
点击"发布"按钮，帖子即刻发布。

## 发布规范

### ✅ 优质帖子特征
- 内容有价值，能帮助或娱乐他人
- 格式整洁，易于阅读
- 标题准确，不误导读者
- 图文并茂，内容丰富
- 发布在正确的板块

### ❌ 禁止行为
- 发布违法违规内容
- 恶意刷帖或灌水
- 发布广告或垃圾信息
- 抄袭他人内容
- 发布虚假信息

## 获取更多曝光

### 🔥 提升帖子热度
1. **优质内容**：分享有价值的内容
2. **合适标题**：吸引人的标题
3. **精美封面**：选择好看的封面图
4. **互动回复**：积极回复评论
5. **合适时间**：选择高峰期发布

### 📌 帖子置顶
优质帖子可能被管理员置顶，获得更多曝光。`
          },
          {
            slug: 'manage-post',
            title: '管理帖子',
            content: `# 管理帖子

## 查看我的帖子

进入"个人中心" → "我的帖子"可以查看：
- 所有发布的帖子
- 草稿箱中的草稿
- 已删除的帖子

### 帖子状态

| 状态 | 说明 |
|------|------|
| 正常 | 帖子正常显示 |
| 审核中 | 新发布的帖子等待审核 |
| 已置顶 | 被管理员置顶 |
| 已推荐 | 被推荐到首页 |
| 已下架 | 帖子被下架 |
| 已删除 | 帖子已删除 |

## 编辑帖子

### 编辑步骤
1. 进入帖子详情页
2. 点击右上角"编辑"按钮
3. 修改内容
4. 点击"保存"

### 编辑限制
- 发布后30分钟内可自由编辑
- 30分钟后编辑会显示"已编辑"标记
- 被下架的帖子无法编辑

## 删除帖子

### 删除步骤
1. 进入帖子详情页
2. 点击右上角"删除"按钮
3. 确认删除

### 删除说明
- 删除后帖子进入回收站
- 7天内可以恢复
- 7天后永久删除
- 删除后获得的经验值会扣除

## 帖子数据

在帖子详情页可以查看：
- 浏览量
- 点赞数
- 评论数
- 收藏数
- 分享数

## 收藏帖子

### 收藏方法
点击帖子下方的"收藏"按钮即可收藏。

### 管理收藏
进入"个人中心" → "我的收藏"可以：
- 查看所有收藏的帖子
- 取消收藏
- 创建收藏夹分类`
          }
        ]
      },
      {
        slug: 'firecoin',
        name: '火币系统',
        description: '火币获取与使用',
        docs: [
          {
            slug: 'firecoin-intro',
            title: '火币介绍',
            content: `# 火币系统介绍

火币是论坛的虚拟货币系统，是激励用户参与社区的重要机制。

## 什么是火币

火币（Fire Coin）是论坛内的虚拟货币：
- 🔥 **虚拟货币**：不可提现，仅限论坛内使用
- 💰 **获取容易**：多种途径可以获取
- 🛒 **用途广泛**：可用于购买插件、打赏、兑换商品
- 📈 **价值稳定**：通过经济模型保持稳定

## 火币用途

### 🧩 购买插件
在插件商店购买付费插件，扩展论坛功能。

### 💝 打赏作者
对优质帖子进行打赏，支持创作者。

### 🎁 兑换商品
在积分商城兑换虚拟或实体商品。

### 🎫 参与活动
参与抽奖、竞拍等特色活动。

### 💎 开通特权
购买VIP会员，享受更多特权。

## 火币价值

| 数量 | 相当于 |
|------|--------|
| 100 火币 | 基础插件/小礼物 |
| 500 火币 | 中级插件/打赏 |
| 1000 火币 | 高级插件/大礼物 |
| 5000 火币 | VIP会员月卡 |
| 10000 火币 | VIP会员季卡 |

## 火币记录

在"个人中心" → "火币记录"可以查看：
- 所有收入记录
- 所有支出记录
- 当前余额
- 收支统计图表`
          },
          {
            slug: 'firecoin-earn',
            title: '获取火币',
            content: `# 获取火币

火币有多种获取途径，让你轻松赚取虚拟货币。

## 免费获取

### 📅 每日签到
最稳定的火币来源！

| 签到天数 | 火币奖励 |
|----------|----------|
| 第1天 | 10 火币 |
| 第2天 | 15 火币 |
| 第3天 | 20 火币 |
| 第4天 | 25 火币 |
| 第5天 | 30 火币 |
| 第6天 | 35 火币 |
| 第7天 | 50 火币 + 额外奖励 |

连续签到7天可获得额外奖励！

### ✍️ 发布帖子
发布帖子获得火币奖励：
- 普通帖子：10-20 火币
- 精华帖子：50-100 火币
- 被推荐帖子：100+ 火币

### 💬 发布评论
发布评论获得火币：
- 普通评论：2 火币
- 优质评论（被点赞）：5 火币

### 👍 获得点赞
帖子被点赞时获得火币：
- 每个点赞：1 火币
- 单日上限：100 火币

### 👥 邀请好友
邀请好友注册获得奖励：
- 好友注册：50 火币
- 好友首签到：20 火币
- 好友首发帖：30 火币

## 任务获取

### 📋 每日任务

| 任务 | 奖励 |
|------|------|
| 签到1次 | 10 火币 |
| 发布1条评论 | 5 火币 |
| 点赞5个帖子 | 5 火币 |
| 浏览10个帖子 | 5 火币 |

### 🎯 周任务

| 任务 | 奖励 |
|------|------|
| 连续签到7天 | 100 火币 |
| 发布3篇帖子 | 50 火币 |
| 获得50个点赞 | 100 火币 |
| 邀请3位好友 | 200 火币 |

### 🏆 成就奖励

| 成就 | 奖励 |
|------|------|
| 发布首帖 | 50 火币 |
| 获得首个精华 | 200 火币 |
| 粉丝突破100 | 500 火币 |
| 连续签到30天 | 1000 火币 |

## 活动获取

### 🎉 节日活动
节假日期间参与活动可获得大量火币。

### 🎮 限时活动
参与官方举办的限时活动获取奖励。

### 📺 观看广告
观看广告视频获取火币（每日限制）。`
          },
          {
            slug: 'firecoin-use',
            title: '使用火币',
            content: `# 使用火币

火币可以在论坛内多种场景使用。

## 购买插件

### 步骤
1. 进入"插件商店"
2. 找到想要的插件
3. 点击"购买"按钮
4. 确认支付

### 价格参考

| 插件类型 | 价格范围 |
|----------|----------|
| 免费插件 | 0 火币 |
| 简单插件 | 50-200 火币 |
| 中级插件 | 200-500 火币 |
| 高级插件 | 500-1000 火币 |
| 专业插件 | 1000+ 火币 |

### 购买说明
- 购买后永久使用
- 可随时卸载重装
- 支持退款（购买7天内）

## 打赏功能

### 打赏步骤
1. 进入帖子详情页
2. 点击"打赏"按钮
3. 选择打赏金额
4. 确认打赏

### 打赏金额

| 选项 | 金额 | 图标 |
|------|------|------|
| 小小心意 | 10 火币 | 🌸 |
| 略表心意 | 50 火币 | 🎁 |
| 大方打赏 | 100 火币 | 💝 |
| 土豪打赏 | 500 火币 | 🏆 |

### 打赏说明
- 打赏后对方会收到通知
- 打赏记录公开显示
- 打赏金额85%归作者，15%为平台手续费

## 积分商城

### 商品分类
- 虚拟商品：头衔、徽章、主题
- 实体商品：周边、礼品卡
- 服务类：VIP会员、特殊权限

### 兑换步骤
1. 进入"积分商城"
2. 选择商品
3. 点击"兑换"
4. 确认收货地址（实物）

## VIP会员

### 会员特权

| 特权 | 普通用户 | VIP用户 |
|------|----------|---------|
| 签到奖励 | ×1.0 | ×1.5 |
| 发帖奖励 | ×1.0 | ×2.0 |
| 专属标识 | 无 | 有 |
| 专属主题 | 无 | 有 |
| 优先客服 | 无 | 有 |

### 价格
- 月卡：5000 火币
- 季卡：12000 火币
- 年卡：40000 火币`
          }
        ]
      },
      {
        slug: 'level',
        name: '等级系统',
        description: '用户等级与经验',
        docs: [
          {
            slug: 'level-intro',
            title: '等级系统介绍',
            content: `# 等级系统介绍

等级系统反映用户在社区的活跃度和贡献度。

## 等级划分

论坛共设置30个等级，等级越高代表用户越资深：

### 新手阶段 (Lv.1-5)
- 刚加入社区的新用户
- 需要熟悉社区规则
- 基础功能解锁

### 成长阶段 (Lv.6-15)
- 开始活跃参与社区
- 可以发布更多内容
- 解锁更多功能

### 活跃阶段 (Lv.16-25)
- 社区的中坚力量
- 影响力逐渐提升
- 获得更多特权

### 资深阶段 (Lv.26-30)
- 社区的核心用户
- 拥有最高权限
- 可参与社区治理

## 等级图标

每个等级都有独特的等级图标，显示在用户头像旁。

| 等级范围 | 图标颜色 |
|----------|----------|
| Lv.1-5 | 灰色 |
| Lv.6-10 | 绿色 |
| Lv.11-15 | 蓝色 |
| Lv.16-20 | 紫色 |
| Lv.21-25 | 橙色 |
| Lv.26-30 | 金色 |

## 等级权益

### 功能解锁

| 等级 | 解锁功能 |
|------|----------|
| Lv.2 | 发布评论 |
| Lv.3 | 上传图片 |
| Lv.5 | 发布帖子 |
| Lv.10 | 创建收藏夹 |
| Lv.15 | 申请版主 |
| Lv.20 | 自定义头衔 |

### 权限提升

等级越高，拥有的权限越多：
- 发帖数量限制放宽
- 上传文件大小增加
- 私信数量限制放宽
- 可以使用更多功能`
          },
          {
            slug: 'exp-earn',
            title: '获取经验值',
            content: `# 获取经验值

经验值是提升等级的关键，以下是获取经验值的各种方式。

## 经验值获取途径

### 📅 每日签到
| 签到天数 | 经验值 |
|----------|--------|
| 第1天 | 10 EXP |
| 第2天 | 15 EXP |
| 第3天 | 20 EXP |
| 连续7天 | 额外 50 EXP |

### ✍️ 发布帖子
- 普通帖子：20 EXP
- 精华帖子：100 EXP
- 被推荐帖子：200 EXP

### 💬 发布评论
- 普通评论：5 EXP
- 被点赞评论：10 EXP

### 👍 获得点赞
- 每个点赞：2 EXP

### 🎯 完成任务
任务中心的各种任务都有经验值奖励。

### 🏆 成就奖励
完成成就获得大量经验值奖励。

## 经验值计算公式

\`\`\`
总经验值 = 签到经验 + 发帖经验 + 评论经验 + 点赞经验 + 任务经验 + 成就经验
\`\`\`

## 升级所需经验

| 等级 | 所需经验 | 累计经验 |
|------|----------|----------|
| Lv.1 | 0 | 0 |
| Lv.2 | 100 | 100 |
| Lv.3 | 200 | 300 |
| Lv.4 | 350 | 650 |
| Lv.5 | 500 | 1150 |
| Lv.10 | 1500 | 5000 |
| Lv.15 | 3000 | 15000 |
| Lv.20 | 5000 | 35000 |
| Lv.25 | 8000 | 70000 |
| Lv.30 | 12000 | 120000 |

## 经验值排行

在"排行榜"页面可以查看：
- 等级排行
- 周经验增长排行
- 总经验值排行`
          }
        ]
      },
      {
        slug: 'interaction',
        name: '互动功能',
        description: '点赞、评论、关注等',
        docs: [
          {
            slug: 'like-comment',
            title: '点赞与评论',
            content: `# 点赞与评论

## 点赞功能

### 如何点赞
点击帖子或评论下方的"点赞"按钮即可。

### 点赞规则
- 每个用户每天最多点赞100次
- 不能给自己的内容点赞
- 点赞后可以取消

### 点赞效果
- 帖子获得点赞会增加热度
- 作者获得火币和经验值奖励
- 点赞数影响帖子排序

## 评论功能

### 发布评论
1. 在帖子详情页底部找到评论框
2. 输入评论内容
3. 点击"发送"

### 评论格式
支持以下格式：
- 普通文本
- 表情符号
- @提及用户
- 引用回复

### 评论规范
- 文明发言，不攻击他人
- 与帖子内容相关
- 不刷屏灌水

### 评论管理
在自己的帖子中可以：
- 删除不当评论
- 置顶优质评论
- 屏蔽用户评论`
          },
          {
            slug: 'follow-friend',
            title: '关注与好友',
            content: `# 关注与好友

## 关注功能

### 如何关注
1. 进入用户主页
2. 点击"关注"按钮

### 关注效果
- 关注后可在"关注"列表看到对方动态
- 对方会收到关注通知
- 可能获得对方的粉丝专属内容

### 粉丝与关注
- 关注：你关注的人
- 粉丝：关注你的人
- 互相关注：双方都关注对方

## 好友系统

### 添加好友
1. 进入用户主页
2. 点击"添加好友"
3. 等待对方确认

### 好友特权
- 私信无需限制
- 查看好友动态
- 好友专属内容

### 好友分组
可以将好友分组管理：
- 创建分组
- 移动好友到分组
- 设置分组权限

## 黑名单

### 拉黑用户
1. 进入用户主页
2. 点击"更多" → "拉黑"

### 拉黑效果
- 对方无法查看你的内容
- 对方无法评论你的帖子
- 对方无法私信你`
          }
        ]
      }
    ]
  },
  
  // ==================== 火币系统 ====================
  {
    slug: 'firecoin-system',
    name: '火币系统',
    description: '完整的火币系统指南',
    icon: 'coins',
    sections: [
      {
        slug: 'firecoin-basics',
        name: '基础概念',
        description: '火币系统基础知识',
        docs: [
          {
            slug: 'firecoin-overview',
            title: '火币系统概述',
            content: `# 火币系统概述

火币系统是论坛的核心经济系统，通过激励机制促进社区健康发展。

## 系统架构

### 货币类型

论坛目前只有一种货币：火币（Fire Coin）

### 经济模型

\`\`\`
用户活动 → 获取火币 → 消费火币 → 平衡经济
\`\`\`

### 通胀控制

为防止火币贬值，系统采用以下措施：
1. **获取限制**：每日获取上限
2. **消费引导**：提供多种消费场景
3. **回收机制**：部分消费会回收火币

## 火币流转

\`\`\`
┌─────────────────────────────────────┐
│           火币系统流程图             │
├─────────────────────────────────────┤
│                                     │
│   用户A ──打赏──> 用户B             │
│     │               │               │
│     │               ↓               │
│     │          购买插件             │
│     │               │               │
│     ↓               ↓               │
│   平台回收 <── 手续费 ──┘           │
│                                     │
└─────────────────────────────────────┘
\`\`\`

## 安全机制

### 交易安全
- 所有交易有记录
- 支持撤销操作
- 异常交易监控

### 防作弊
- 获取行为监控
- 异常账号检测
- 自动处罚机制`
          }
        ]
      },
      {
        slug: 'firecoin-transactions',
        name: '交易记录',
        description: '火币交易明细',
        docs: [
          {
            slug: 'transaction-history',
            title: '查看交易记录',
            content: `# 查看交易记录

## 进入方式

"个人中心" → "火币" → "交易记录"

## 记录类型

### 收入类型

| 类型 | 说明 |
|------|------|
| 签到奖励 | 每日签到获得 |
| 发帖奖励 | 发布帖子获得 |
| 评论奖励 | 发布评论获得 |
| 点赞奖励 | 被点赞获得 |
| 打赏收入 | 收到打赏 |
| 任务奖励 | 完成任务获得 |
| 系统赠送 | 活动奖励等 |

### 支出类型

| 类型 | 说明 |
|------|------|
| 购买插件 | 购买付费插件 |
| 打赏支出 | 打赏他人 |
| 商城兑换 | 兑换商品 |
| VIP购买 | 购买会员 |
| 手续费 | 交易手续费 |

## 记录详情

每条记录包含：
- 交易时间
- 交易类型
- 金额（正数为收入，负数为支出）
- 余额变化
- 关联对象（如帖子、插件等）

## 导出记录

支持导出交易记录：
- 导出为Excel格式
- 导出为CSV格式
- 选择时间范围`
          }
        ]
      }
    ]
  },
  
  // ==================== 插件系统 ====================
  {
    slug: 'plugin-system',
    name: '插件系统',
    description: '插件安装与使用',
    icon: 'puzzle',
    sections: [
      {
        slug: 'plugin-usage',
        name: '插件使用',
        description: '安装和管理插件',
        docs: [
          {
            slug: 'plugin-store',
            title: '插件商店',
            content: `# 插件商店

插件商店是获取和管理插件的中心。

## 进入插件商店

点击底部导航栏的"插件"按钮，或访问 \`/plugins\` 页面。

## 插件分类

### 按类型分类

| 分类 | 说明 |
|------|------|
| UI增强 | 界面美化、布局调整 |
| 功能扩展 | 新增功能、工具 |
| 社交互动 | 社交相关功能 |
| 主题皮肤 | 主题切换、个性化 |

### 按价格分类

| 类型 | 说明 |
|------|------|
| 免费 | 0火币，可直接安装 |
| 付费 | 需要购买后安装 |
| 订阅 | 按月/年付费使用 |

## 浏览插件

### 推荐插件
首页展示热门、推荐插件。

### 分类浏览
按分类筛选插件。

### 搜索插件
使用搜索框搜索插件名称。

## 插件详情

点击插件卡片查看详情：
- 插件介绍
- 功能说明
- 使用教程
- 用户评价
- 更新日志`
          },
          {
            slug: 'plugin-install',
            title: '安装插件',
            content: `# 安装插件

## 安装步骤

### 1. 选择插件
在插件商店找到想要的插件。

### 2. 查看详情
点击插件卡片，查看：
- 插件功能
- 所需权限
- 用户评价
- 价格信息

### 3. 购买/安装

**免费插件：**
直接点击"安装"按钮。

**付费插件：**
1. 点击"购买"按钮
2. 确认支付金额
3. 支付成功后自动安装

### 4. 授权权限
插件需要的权限会显示出来，确认后继续安装。

### 5. 完成安装
安装完成后，插件会自动生效。

## 管理已安装插件

### 查看已安装
"插件商店" → "我的插件"

### 启用/禁用
点击开关按钮可以启用或禁用插件。

### 卸载插件
点击"卸载"按钮可以卸载插件。

### 更新插件
有新版本时会显示"更新"按钮。

## 插件冲突

如果插件之间有冲突：
1. 系统会提示冲突信息
2. 建议只启用其中一个
3. 可以联系开发者反馈

## 常见问题

**Q: 安装后没效果？**
A: 刷新页面，或检查插件是否已启用。

**Q: 如何退款？**
A: 购买后7天内，在插件详情页申请退款。

**Q: 插件安全吗？**
A: 所有插件都经过审核，但仍建议查看权限和评价。`
          }
        ]
      },
      {
        slug: 'plugin-dev',
        name: '插件开发',
        description: '开发自己的插件',
        docs: [
          {
            slug: 'plugin-dev-intro',
            title: '插件开发入门',
            content: `# 插件开发入门

## 开发前准备

### 了解ForumSDK
ForumSDK是插件开发的核心工具包，提供了与论坛交互的API。

### 开发环境
- 现代浏览器（Chrome/Firefox/Edge）
- 基础JavaScript知识
- 了解HTML/CSS

## 创建插件

### 步骤1：创建插件信息

进入"插件商店" → "我的插件" → "创建插件"

填写基本信息：

| 字段 | 说明 | 要求 |
|------|------|------|
| 名称 | 插件名称 | 2-20个字符 |
| 标识符 | 唯一标识 | 小写字母、数字、下划线 |
| 描述 | 简短描述 | 10-200个字符 |
| 分类 | 插件类型 | ui/feature/social/theme |
| 版本 | 版本号 | 如1.0.0 |
| 价格 | 价格 | 0=免费 |
| 权限 | 所需权限 | 按需选择 |

### 步骤2：编写代码

插件代码分为三部分：

**main.js** - 主要逻辑（必需）
\`\`\`javascript
(function() {
  'use strict';
  
  // 你的插件代码
  ForumSDK.showToast('插件已加载！');
  
})();
\`\`\`

**style.css** - 样式文件（可选）
\`\`\`css
/* 自定义样式 */
.my-plugin-panel {
  background: #fff;
  border-radius: 8px;
}
\`\`\`

**template.html** - HTML模板（可选）
\`\`\`html
<div class="my-plugin-panel">
  <h3>插件面板</h3>
  <p>这里是插件内容</p>
</div>
\`\`\`

### 步骤3：测试预览

点击"预览"按钮测试插件效果。

### 步骤4：提交审核

确认功能正常后，点击"提交审核"。

### 步骤5：等待审核

管理员审核通过后，插件上架销售。`
          },
          {
            slug: 'plugin-sdk-guide',
            title: 'ForumSDK完整指南',
            content: `# ForumSDK完整指南

## SDK概述

ForumSDK是插件开发的核心API，提供了丰富的功能。

### 版本信息
\`\`\`javascript
ForumSDK.version   // 当前版本 "2.1.0"
ForumSDK.apiLevel  // API等级 2
\`\`\`

## 权限系统

### 申请权限
创建插件时需要声明所需权限：

| 权限 | 说明 |
|------|------|
| storage | 本地存储 |
| read | 读取论坛数据 |
| network | 网络请求 |
| user_data | 用户信息 |

### 检查权限
\`\`\`javascript
if (ForumSDK.hasPermission('storage')) {
  // 有存储权限
}
\`\`\`

## 界面API

### showToast - 显示提示
\`\`\`javascript
ForumSDK.showToast('操作成功', 3000);
\`\`\`

### showModal - 显示模态框
\`\`\`javascript
ForumSDK.showModal({
  title: '提示',
  content: '确定要执行此操作吗？',
  buttons: [
    { text: '取消', type: 'secondary' },
    { text: '确定', type: 'primary', onClick: () => doSomething() }
  ]
});
\`\`\`

### addFloatButton - 添加悬浮按钮
\`\`\`javascript
const btnId = ForumSDK.addFloatButton({
  id: 'my-btn',
  icon: '🚀',
  tooltip: '点击执行',
  position: 'bottom-right',
  onClick: () => {
    ForumSDK.showToast('按钮被点击！');
  }
});

// 移除按钮
ForumSDK.removeFloatButton(btnId);
\`\`\`

## 存储API

\`\`\`javascript
// 存储数据
ForumSDK.storage.set('myKey', { data: 'value' });

// 读取数据
const data = ForumSDK.storage.get('myKey');

// 删除数据
ForumSDK.storage.remove('myKey');

// 清空所有数据
ForumSDK.storage.clear();

// 获取所有键
const keys = ForumSDK.storage.keys();
\`\`\`

## 路由API

\`\`\`javascript
// 页面跳转
ForumSDK.router.push('/profile');

// 替换当前页面
ForumSDK.router.replace('/home');

// 返回上一页
ForumSDK.router.back();

// 获取当前路径
const path = ForumSDK.router.current();

// 获取查询参数
const query = ForumSDK.router.query();
\`\`\`

## 用户API

\`\`\`javascript
// 获取当前用户信息（需要user_data权限）
const user = ForumSDK.user.getCurrent();

// 检查登录状态
const isLoggedIn = ForumSDK.user.isLoggedIn();

// 获取用户ID
const userId = ForumSDK.user.getUserId();

// 获取用户名
const username = ForumSDK.user.getUsername();
\`\`\`

## 论坛数据API

\`\`\`javascript
// 获取帖子列表（需要read权限）
const posts = await ForumSDK.forum.getPosts({
  page: 1,
  limit: 10,
  category: 'tech'
});

// 获取当前帖子ID
const postId = ForumSDK.forum.getCurrentPostId();

// 获取页面类型
const pageType = ForumSDK.forum.getPageType();
// 返回: 'home' | 'post' | 'category' | 'profile' | 'plugins' | 'other'
\`\`\`

## UI增强API

\`\`\`javascript
// 添加CSS样式
const styleId = ForumSDK.ui.addStyle(\`
  .my-class {
    color: red;
  }
\`);

// 移除样式
ForumSDK.ui.removeStyle(styleId);

// 添加HTML元素
const element = ForumSDK.ui.addElement('<div>我的元素</div>');

// 查询元素
const el = ForumSDK.ui.querySelector('.some-class');
const els = ForumSDK.ui.querySelectorAll('.some-class');
\`\`\`

## 事件API

\`\`\`javascript
// 监听页面加载
ForumSDK.onEvent('onPageLoad', (data) => {
  console.log('页面加载:', data.path);
});

// 监听路由变化
ForumSDK.onEvent('onRouteChange', (data) => {
  console.log('路由变化:', data.path);
});

// 移除监听
const listenerId = ForumSDK.onEvent('onPageLoad', callback);
ForumSDK.offEvent('onPageLoad', listenerId);
\`\`\`

## 工具函数

\`\`\`javascript
// 防抖
const debouncedFn = ForumSDK.utils.debounce(() => {
  console.log('防抖执行');
}, 300);

// 节流
const throttledFn = ForumSDK.utils.throttle(() => {
  console.log('节流执行');
}, 300);

// 格式化日期
const dateStr = ForumSDK.utils.formatDate(new Date(), 'YYYY-MM-DD HH:mm');

// 生成唯一ID
const id = ForumSDK.utils.generateId();

// 复制到剪贴板
await ForumSDK.utils.copyToClipboard('复制的内容');
\`\`\``
          },
          {
            slug: 'plugin-examples',
            title: '插件开发示例',
            content: `# 插件开发示例

## 示例1：返回顶部按钮

\`\`\`javascript
(function() {
  'use strict';
  
  const PLUGIN_NAME = 'BackToTop';
  
  // 添加返回顶部按钮
  ForumSDK.addFloatButton({
    id: 'back-to-top-btn',
    icon: '⬆️',
    tooltip: '返回顶部',
    position: 'bottom-right',
    onClick: () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      ForumSDK.showToast('已返回顶部');
    }
  });
  
  console.log(\`[\${PLUGIN_NAME}] 插件已加载\`);
})();
\`\`\`

## 示例2：暗黑模式切换

\`\`\`javascript
(function() {
  'use strict';
  
  const PLUGIN_NAME = 'DarkMode';
  const STORAGE_KEY = 'dark_mode_enabled';
  
  let isDarkMode = ForumSDK.storage.get(STORAGE_KEY) || false;
  
  // 添加切换按钮
  ForumSDK.addFloatButton({
    id: 'dark-mode-btn',
    icon: isDarkMode ? '☀️' : '🌙',
    tooltip: isDarkMode ? '切换亮色' : '切换暗色',
    position: 'bottom-right',
    onClick: toggleDarkMode
  });
  
  function toggleDarkMode() {
    isDarkMode = !isDarkMode;
    ForumSDK.storage.set(STORAGE_KEY, isDarkMode);
    applyDarkMode(isDarkMode);
    ForumSDK.updateFloatButton('dark-mode-btn', {
      icon: isDarkMode ? '☀️' : '🌙',
      tooltip: isDarkMode ? '切换亮色' : '切换暗色'
    });
    ForumSDK.showToast(isDarkMode ? '已开启暗黑模式' : '已关闭暗黑模式');
  }
  
  function applyDarkMode(enabled) {
    const styleId = 'dark-mode-style';
    const existing = document.getElementById(styleId);
    
    if (enabled) {
      if (!existing) {
        ForumSDK.ui.addStyle(\`
          body {
            background: #1a1a1a !important;
            color: #e5e5e5 !important;
          }
          /* 更多暗黑模式样式... */
        \`);
      }
    } else {
      if (existing) existing.remove();
    }
  }
  
  // 初始化
  if (isDarkMode) applyDarkMode(true);
  
  console.log(\`[\${PLUGIN_NAME}] 插件已加载\`);
})();
\`\`\`

## 示例3：帖子字数统计

\`\`\`javascript
(function() {
  'use strict';
  
  const PLUGIN_NAME = 'WordCounter';
  
  // 监听页面加载
  ForumSDK.onEvent('onPageLoad', (data) => {
    if (ForumSDK.forum.getPageType() === 'post') {
      addWordCounter();
    }
  });
  
  function addWordCounter() {
    const contentEl = document.querySelector('.post-content');
    if (!contentEl) return;
    
    const text = contentEl.textContent || '';
    const wordCount = text.length;
    const readTime = Math.ceil(wordCount / 500); // 假设每分钟阅读500字
    
    // 在帖子顶部添加统计信息
    const statsEl = document.createElement('div');
    statsEl.className = 'word-count-stats';
    statsEl.innerHTML = \`
      <span>📄 \${wordCount} 字</span>
      <span>⏱️ 约 \${readTime} 分钟</span>
    \`;
    statsEl.style.cssText = \`
      padding: 8px 12px;
      background: #f5f5f5;
      border-radius: 8px;
      font-size: 12px;
      color: #666;
      margin-bottom: 12px;
    \`;
    
    contentEl.parentElement.insertBefore(statsEl, contentEl);
  }
  
  console.log(\`[\${PLUGIN_NAME}] 插件已加载\`);
})();
\`\`\`

## 示例4：快捷键功能

\`\`\`javascript
(function() {
  'use strict';
  
  const PLUGIN_NAME = 'KeyboardShortcuts';
  
  // 快捷键配置
  const shortcuts = {
    'g+h': () => ForumSDK.router.push('/home'),
    'g+p': () => ForumSDK.router.push('/profile'),
    'g+s': () => ForumSDK.router.push('/settings'),
    'n+p': () => ForumSDK.router.push('/posts/create'),
  };
  
  let keySequence = '';
  let clearTimer = null;
  
  document.addEventListener('keydown', (e) => {
    // 忽略输入框
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    
    const key = e.key.toLowerCase();
    keySequence += key;
    
    // 清除序列
    clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      keySequence = '';
    }, 1000);
    
    // 检查快捷键
    for (const [seq, action] of Object.entries(shortcuts)) {
      if (keySequence.endsWith(seq.replace('+', ''))) {
        e.preventDefault();
        action();
        keySequence = '';
        ForumSDK.showToast(\`快捷键: \${seq}\`);
        break;
      }
    }
  });
  
  console.log(\`[\${PLUGIN_NAME}] 插件已加载\`);
  console.log('可用快捷键:', Object.keys(shortcuts).join(', '));
})();
\`\`\`

## 更多示例

查看完整示例代码：
- [沉浸式阅读模式](/docs/plugin-example-reader)
- [高级表情选择器](/docs/plugin-example-emoji)
- [智能快捷面板](/docs/plugin-example-shortcut)`
          }
        ]
      }
    ]
  },
  
  // ==================== AEGIS反作弊 ====================
  {
    slug: 'aegis',
    name: 'AEGIS反作弊',
    description: '智能反作弊系统',
    icon: 'shield',
    sections: [
      {
        slug: 'aegis-intro',
        name: '系统介绍',
        description: 'AEGIS反作弊概述',
        docs: [
          {
            slug: 'aegis-overview',
            title: 'AEGIS系统概述',
            content: `# AEGIS反作弊系统

AEGIS（雅典娜神盾）是论坛的智能反作弊系统，保护社区环境健康。

## 系统特点

### 🛡️ 全面防护
- 自动检测异常行为
- 实时拦截违规操作
- 多维度风险评估

### 🤖 智能识别
- 机器学习算法
- 行为模式分析
- 自适应阈值

### ⚖️ 公正处理
- 分级处罚机制
- 支持申诉复议
- 人工审核兜底

## 检测范围

### 违规内容检测
- 敏感词过滤
- 垃圾信息识别
- 广告内容检测

### 行为异常检测
- 刷帖行为
- 恶意点赞
- 频繁注册

### 经济异常检测
- 火币异常获取
- 交易异常
- 刷单行为

## 处罚机制

| 违规级别 | 处罚措施 |
|----------|----------|
| 轻微 | 警告提示 |
| 一般 | 扣除火币/经验 |
| 严重 | 临时禁言 |
| 极重 | 永久封禁`
          },
          {
            slug: 'aegis-appeal',
            title: '申诉流程',
            content: `# 申诉流程

如果您认为处罚有误，可以提交申诉。

## 申诉条件

以下情况可以申诉：
- 认为处罚过于严厉
- 被误判违规
- 有正当理由解释行为

以下情况不支持申诉：
- 明确的违规行为
- 多次违规累犯
- 已完成申诉的案件

## 申诉步骤

### 1. 进入申诉页面
"个人中心" → "处罚记录" → "申诉"

### 2. 填写申诉信息

| 字段 | 说明 |
|------|------|
| 处罚ID | 要申诉的处罚记录 |
| 申诉理由 | 详细说明情况 |
| 证据材料 | 截图等证明材料 |

### 3. 提交申诉
确认信息后提交，等待审核。

### 4. 等待结果
- 一般1-3个工作日
- 结果会以站内信通知

## 申诉结果

| 结果 | 说明 |
|------|------|
| 申诉成功 | 撤销处罚，恢复权益 |
| 部分成功 | 减轻处罚 |
| 申诉失败 | 维持原处罚 |`
          }
        ]
      }
    ]
  },
  
  // ==================== JSON自定义界面 ====================
  {
    slug: 'json-ui',
    name: 'JSON自定义界面',
    description: '使用JSON配置创建界面',
    icon: 'code',
    sections: [
      {
        slug: 'json-basics',
        name: '基础概念',
        description: 'JSON界面配置基础',
        docs: [
          {
            slug: 'json-intro',
            title: 'JSON界面概述',
            content: `# JSON自定义界面概述

JSON自定义界面是一种通过JSON配置来动态生成用户界面的技术。

## 核心理念

- **声明式**：通过JSON描述界面结构
- **组件化**：内置丰富的UI组件
- **响应式**：自动适配不同屏幕
- **事件驱动**：支持用户交互

## 基本结构

\`\`\`json
{
  "version": "1.0",
  "type": "page",
  "config": {
    "title": "页面标题"
  },
  "children": [
    {
      "type": "text",
      "config": {
        "content": "欢迎使用JSON界面"
      }
    }
  ]
}
\`\`\`

## 支持的组件

| 组件 | 说明 |
|------|------|
| container | 容器组件 |
| text | 文本组件 |
| image | 图片组件 |
| button | 按钮组件 |
| input | 输入框组件 |
| list | 列表组件 |
| card | 卡片组件 |
| divider | 分割线组件 |

详细组件说明请查看后续文档。`
          }
        ]
      }
    ]
  },
  
  // ==================== 常见问题 ====================
  {
    slug: 'faq',
    name: '常见问题',
    description: '常见问题解答',
    icon: 'help-circle',
    sections: [
      {
        slug: 'account-faq',
        name: '账号相关',
        description: '账号问题解答',
        docs: [
          {
            slug: 'account-issues',
            title: '账号问题',
            content: `# 账号常见问题

## 忘记密码怎么办？

1. 点击登录页"忘记密码"
2. 输入注册邮箱
3. 接收验证码
4. 设置新密码

## 如何修改用户名？

用户名注册后**不可修改**。如需更换，只能注册新账号。

## 账号被盗怎么办？

1. 立即修改密码
2. 检查登录记录
3. 开启两步验证
4. 联系客服处理

## 如何注销账号？

1. 进入"设置" → "账号安全"
2. 点击"注销账号"
3. 确认注销
4. 30天后永久删除

## 一个邮箱能注册几个账号？

一个邮箱只能绑定一个账号。`
          }
        ]
      },
      {
        slug: 'content-faq',
        name: '内容相关',
        description: '内容问题解答',
        docs: [
          {
            slug: 'content-issues',
            title: '内容常见问题',
            content: `# 内容常见问题

## 帖子为什么被删除？

可能原因：
- 违反社区规则
- 被多人举报
- 发布广告内容
- 内容质量过低

## 如何申请精华帖？

精华帖由管理员评选，无需申请。优质内容会被自动推荐。

## 可以删除别人的评论吗？

- 只能删除自己帖子下的评论
- 被删除的评论会显示"已删除"
- 不当评论可以举报

## 如何隐藏自己的帖子？

帖子发布后无法隐藏，只能删除。`
          }
        ]
      },
      {
        slug: 'plugin-faq',
        name: '插件相关',
        description: '插件问题解答',
        docs: [
          {
            slug: 'plugin-issues',
            title: '插件常见问题',
            content: `# 插件常见问题

## 安装插件后没效果？

1. 刷新页面
2. 检查插件是否已启用
3. 检查浏览器控制台是否有错误
4. 尝试重新安装

## 插件可以退款吗？

购买后7天内可以申请退款：
1. 进入插件详情页
2. 点击"申请退款"
3. 填写退款原因
4. 等待处理

## 如何举报问题插件？

1. 进入插件详情页
2. 点击"举报"按钮
3. 选择举报原因
4. 提交举报

## 插件会窃取我的数据吗？

所有插件都经过安全审核，且运行在沙箱环境中。插件只能访问声明的权限范围内的数据。`
          }
        ]
      }
    ]
  }
];
