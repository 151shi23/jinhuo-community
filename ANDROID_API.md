# 论坛 API 文档 - 安卓应用适配指南

## 基础信息

### Base URL
```
https://your-domain.com/api
```

### 认证方式
大部分 API 需要 JWT 认证。登录后获取 token，在请求头中携带：
```
Authorization: Bearer <token>
```

### 通用响应格式
```json
// 成功
{ "success": true, "data": {...} }

// 失败
{ "error": "错误信息" }
```

### 通用 HTTP 状态码
| 状态码 | 含义 |
|--------|------|
| 200 | 成功 |
| 201 | 创建成功 |
| 400 | 参数错误 |
| 401 | 未认证 |
| 403 | 无权限 |
| 404 | 资源不存在 |
| 500 | 服务器错误 |

---

## 一、认证模块

### 1.1 发送验证码
```
POST /api/auth/send-code
```

**请求体：**
```json
{
  "email": "user@example.com",
  "type": "login"  // login | register | reset
}
```

**响应：**
```json
{ "success": true, "message": "验证码已发送" }
```

---

### 1.2 验证码登录/注册
```
POST /api/auth/verify
```

**请求体：**
```json
{
  "email": "user@example.com",
  "code": "123456"
}
```

**响应：**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "username": "用户名",
    "avatar": "https://...",
    "role": "user"
  }
}
```

---

### 1.3 密码登录
```
POST /api/auth/login-password
```

**请求体：**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**响应：** 同 1.2

---

### 1.4 注册
```
POST /api/auth/register
```

**请求体：**
```json
{
  "email": "user@example.com",
  "username": "新用户",
  "password": "password123",
  "code": "123456"
}
```

**响应：** 同 1.2

---

### 1.5 检查封禁状态
```
GET /api/auth/check-ban?email=user@example.com
```

**响应：**
```json
{ "banned": false }
```

---

## 二、帖子模块

### 2.1 获取帖子列表
```
GET /api/posts?page=1&limit=20&category_id=1
```

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| page | number | 否 | 页码，默认1 |
| limit | number | 否 | 每页数量，默认20 |
| category_id | number | 否 | 分类ID |
| search | string | 否 | 搜索关键词 |

**响应：**
```json
{
  "success": true,
  "posts": [
    {
      "id": 1,
      "title": "帖子标题",
      "content": "帖子内容...",
      "author_id": 1,
      "author_name": "作者名",
      "author_avatar": "https://...",
      "category_id": 1,
      "category_name": "分类名",
      "likes_count": 10,
      "comments_count": 5,
      "views_count": 100,
      "is_pinned": false,
      "is_featured": false,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

---

### 2.2 获取帖子详情
```
GET /api/posts/[id]
```

**响应：**
```json
{
  "success": true,
  "post": {
    "id": 1,
    "title": "帖子标题",
    "content": "完整帖子内容...",
    "author_id": 1,
    "author_name": "作者名",
    "author_avatar": "https://...",
    "category_id": 1,
    "category_name": "分类名",
    "likes_count": 10,
    "comments_count": 5,
    "views_count": 100,
    "is_pinned": false,
    "is_featured": false,
    "is_liked": false,
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z"
  },
  "comments": [
    {
      "id": 1,
      "content": "评论内容",
      "author_id": 2,
      "author_name": "评论者",
      "author_avatar": "https://...",
      "likes_count": 3,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

### 2.3 发布帖子
```
POST /api/posts
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "title": "帖子标题",
  "content": "帖子内容（支持Markdown）",
  "category_id": 1
}
```

**响应：**
```json
{
  "success": true,
  "post": { "id": 1, ... }
}
```

---

### 2.4 点赞/取消点赞
```
POST /api/posts/[id]/like
Authorization: Bearer <token>
```

**响应：**
```json
{
  "success": true,
  "liked": true,
  "likes_count": 11
}
```

---

### 2.5 发表评论
```
POST /api/posts/[id]/comments
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "content": "评论内容"
}
```

**响应：**
```json
{
  "success": true,
  "comment": { "id": 1, ... }
}
```

---

### 2.6 删除帖子
```
DELETE /api/posts/[id]
Authorization: Bearer <token>
```

**响应：**
```json
{ "success": true }
```

---

## 三、用户模块

### 3.1 获取用户资料
```
GET /api/users/[id]
```

**响应：**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "用户名",
    "email": "user@example.com",
    "avatar": "https://...",
    "bio": "个人简介",
    "role": "user",
    "fire_coins": 100,
    "posts_count": 10,
    "comments_count": 50,
    "likes_received": 200,
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

---

### 3.2 更新用户资料
```
PUT /api/users/profile
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "username": "新用户名",
  "bio": "新简介",
  "avatar": "https://..."
}
```

**响应：**
```json
{ "success": true }
```

---

### 3.3 获取用户帖子
```
GET /api/users/[id]/posts?page=1&limit=20
```

**响应：** 同 2.1

---

### 3.4 搜索用户
```
GET /api/users/search?q=关键词
```

**响应：**
```json
{
  "success": true,
  "users": [
    { "id": 1, "username": "用户名", "avatar": "..." }
  ]
}
```

---

## 四、火币（虚拟货币）模块

### 4.1 获取余额
```
GET /api/users/profile
Authorization: Bearer <token>
```

**响应中包含：**
```json
{
  "user": {
    "fire_coins": 100
  }
}
```

---

### 4.2 火币历史记录
```
GET /api/point-history?page=1&limit=20
Authorization: Bearer <token>
```

**响应：**
```json
{
  "success": true,
  "history": [
    {
      "id": 1,
      "type": "earn",
      "amount": 10,
      "description": "发帖奖励",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

## 五、赛事模块

### 5.1 获取赛事列表
```
GET /api/tournaments?status=active&game_id=1
```

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| status | string | 否 | 状态：registration/ongoing/completed |
| game_id | number | 否 | 游戏ID |

**响应：**
```json
{
  "success": true,
  "tournaments": [
    {
      "id": 1,
      "name": "赛事名称",
      "description": "赛事描述",
      "game_id": 1,
      "game_name": "王者荣耀",
      "game_icon": "👑",
      "format": "single_elimination",
      "status": "registration",
      "max_participants": 16,
      "current_participants": 8,
      "start_date": "2024-02-01",
      "end_date": "2024-02-15",
      "prize_pool": 1000,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

### 5.2 获取赛事详情
```
GET /api/tournaments/[id]
```

**响应：**
```json
{
  "success": true,
  "tournament": {
    "id": 1,
    "name": "赛事名称",
    "description": "赛事描述",
    "rules": "赛事规则",
    "game_id": 1,
    "game_name": "王者荣耀",
    "format": "single_elimination",
    "status": "registration",
    "max_participants": 16,
    "start_date": "2024-02-01",
    "end_date": "2024-02-15",
    "prize_pool": 1000,
    "betting_enabled": true,
    "min_bet": 10,
    "max_bet": 1000
  },
  "participants": [
    {
      "id": 1,
      "user_id": 1,
      "username": "选手名",
      "avatar": "https://...",
      "seed": 1,
      "status": "confirmed",
      "wins": 0,
      "losses": 0,
      "points": 0
    }
  ],
  "matches": [
    {
      "id": 1,
      "round": 1,
      "match_number": 1,
      "participant_a_id": 1,
      "participant_a_name": "选手A",
      "participant_b_id": 2,
      "participant_b_name": "选手B",
      "score_a": 0,
      "score_b": 0,
      "status": "pending",
      "scheduled_at": "2024-02-01T10:00:00Z",
      "winner_id": null
    }
  ],
  "news": [
    {
      "id": 1,
      "title": "赛事预告",
      "content": "赛事即将开始...",
      "type": "announcement",
      "created_at": "2024-01-15T00:00:00Z"
    }
  ]
}
```

---

### 5.3 报名参赛
```
POST /api/tournaments/[id]
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "action": "register"
}
```

**响应：**
```json
{ "success": true, "message": "报名成功" }
```

---

### 5.4 取消报名
```
POST /api/tournaments/[id]
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "action": "unregister"
}
```

**响应：**
```json
{ "success": true, "message": "已取消报名" }
```

---

### 5.5 通过链接报名
```
GET /api/tournaments/register?t=<token>
```

**响应：**
```json
{
  "success": true,
  "tournament": {
    "id": 1,
    "name": "赛事名称",
    "tournament_type": "team",
    "team_size": 5,
    "max_participants": 16,
    "current_participants": 8,
    "game_name": "王者荣耀"
  }
}
```

---

### 5.6 提交报名（链接报名）
```
POST /api/tournaments/register
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "token": "reg_xxx",
  "team_name": "战队名",
  "game_account_id": "游戏账号ID",
  "members": [
    { "name": "队员1", "game_id": "游戏ID1" },
    { "name": "队员2", "game_id": "游戏ID2" }
  ]
}
```

**响应：**
```json
{ "success": true, "message": "报名成功" }
```

---

### 5.7 押注
```
POST /api/tournaments/[id]/bet
Authorization: Bearer <token>
```

**请求体：**
```json
{
  "match_id": 1,
  "participant_id": 1,
  "amount": 100
}
```

**响应：**
```json
{
  "success": true,
  "bet": {
    "id": 1,
    "match_id": 1,
    "participant_id": 1,
    "amount": 100,
    "odds": 1.5,
    "potential_win": 150,
    "status": "pending"
  }
}
```

---

### 5.8 查看押注记录
```
GET /api/tournaments/[id]/bet
Authorization: Bearer <token>
```

**响应：**
```json
{
  "success": true,
  "bets": [
    {
      "id": 1,
      "match_id": 1,
      "participant_id": 1,
      "participant_name": "选手名",
      "amount": 100,
      "odds": 1.5,
      "potential_win": 150,
      "status": "pending",
      "created_at": "2024-02-01T10:00:00Z"
    }
  ],
  "config": {
    "enabled": true,
    "min_bet": 10,
    "max_bet": 1000,
    "odds_mode": "dynamic"
  }
}
```

---

### 5.9 获取游戏列表
```
GET /api/tournaments/games
```

**响应：**
```json
{
  "success": true,
  "games": [
    {
      "id": 1,
      "name": "honor_of_kings",
      "display_name": "王者荣耀",
      "icon": "👑",
      "description": "腾讯天美MOBA手游"
    },
    {
      "id": 2,
      "name": "minecraft",
      "display_name": "我的世界",
      "icon": "⛏️",
      "description": "沙盒建造游戏"
    },
    {
      "id": 3,
      "name": "call_of_duty",
      "display_name": "使命召唤",
      "icon": "🎯",
      "description": "FPS射击游戏"
    },
    {
      "id": 4,
      "name": "delta_force",
      "display_name": "三角洲行动",
      "icon": "🔫",
      "description": "战术射击游戏"
    }
  ]
}
```

---

## 六、公告模块

### 6.1 获取公告列表
```
GET /api/announcements?page=1&limit=10
```

**响应：**
```json
{
  "success": true,
  "announcements": [
    {
      "id": 1,
      "title": "公告标题",
      "content": "公告内容",
      "type": "info",
      "is_pinned": false,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

### 6.2 获取未读公告数
```
GET /api/announcements/unread-count
Authorization: Bearer <token>
```

**响应：**
```json
{ "count": 3 }
```

---

### 6.3 标记公告已读
```
POST /api/announcements/[id]/read
Authorization: Bearer <token>
```

**响应：**
```json
{ "success": true }
```

---

## 七、轮播图模块

### 7.1 获取轮播图
```
GET /api/banners?position=home
```

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| position | string | 否 | 位置：home/post/sidebar |

**响应：**
```json
{
  "success": true,
  "banners": [
    {
      "id": 1,
      "title": "轮播标题",
      "image_url": "https://...",
      "link_url": "https://...",
      "position": "home",
      "sort_order": 1
    }
  ]
}
```

---

## 八、分类模块

### 8.1 获取分类列表
```
GET /api/categories
```

**响应：**
```json
{
  "success": true,
  "categories": [
    {
      "id": 1,
      "name": "分类名",
      "description": "分类描述",
      "icon": "📁",
      "posts_count": 100
    }
  ]
}
```

---

## 九、搜索模块

### 9.1 搜索帖子
```
GET /api/search?q=关键词&type=posts&page=1&limit=20
```

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| q | string | 是 | 搜索关键词 |
| type | string | 否 | 类型：posts/users |
| page | number | 否 | 页码 |
| limit | number | 否 | 每页数量 |

**响应：**
```json
{
  "success": true,
  "results": [...],
  "total": 50
}
```

---

## 十、商城系统模块

### 10.1 获取频道商店商品列表
```
GET /api/channel-pro/{channelId}/shop/products
```

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| userId | number | 否 | 传入时为管理端，返回所有商品（含下架） |

**响应：**
```json
{
  "success": true,
  "products": [
    {
      "id": 1,
      "name": "商品名称",
      "description": "商品描述",
      "type": "digital",
      "price": 100,
      "stock": 50,
      "cover_image": "https://...",
      "is_active": true,
      "sales_count": 10
    }
  ]
}
```

---

### 10.2 购买商品
```
POST /api/channel-pro/{channelId}/shop/buy
```

**请求体：**
```json
{
  "userId": 1,
  "productId": 1,
  "quantity": 1
}
```

**响应：**
```json
{
  "success": true,
  "order": {
    "id": 1,
    "product_name": "商品名称",
    "total_price": 100,
    "status": "completed"
  },
  "new_balance": 900
}
```

**错误码：**
| 错误 | 说明 |
|------|------|
| 商品不存在 | 商品ID无效 |
| 商品已下架 | 商品不可购买 |
| 库存不足 | 库存不够 |
| 余额不足 | 火币不够 |

---

### 10.3 查看我的订单
```
GET /api/channel-pro/{channelId}/shop/my-orders?userId=1
```

**响应：**
```json
{
  "success": true,
  "orders": [
    {
      "id": 1,
      "product_name": "商品名称",
      "quantity": 1,
      "total_price": 100,
      "status": "completed",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

### 10.4 商品库存查询
```
GET /api/channel-pro/{channelId}/shop/stock?productId=1
```

**响应：**
```json
{
  "success": true,
  "stock": {
    "product_id": 1,
    "stock": 50,
    "is_active": true
  }
}
```

---

### 10.5 商店统计（公开）
```
GET /api/channel-pro/{channelId}/shop/stats
```

**响应：**
```json
{
  "success": true,
  "stats": {
    "total_products": 10,
    "total_sales": 100,
    "total_revenue": 5000
  }
}
```

---

## 十一、兑换码系统

### 11.1 兑换兑换码
```
POST /api/redeem
```

**请求体：**
```json
{
  "userId": 1,
  "code": "WELCOME100"
}
```

**响应：**
```json
{
  "success": true,
  "reward": {
    "type": "coins",
    "amount": 100,
    "description": "新手欢迎礼包"
  },
  "new_balance": 200
}
```

**错误码：**
| 错误 | 说明 |
|------|------|
| 兑换码不存在 | 无效的兑换码 |
| 兑换码已过期 | 超过有效期 |
| 兑换码已用完 | 达到最大使用次数 |
| 您已兑换过此码 | 用户已兑换 |

---

### 11.2 兑换码类型
| 类型 | type 值 | 说明 |
|------|---------|------|
| 火币 | coins | 增加用户火币余额 |
| 主题 | theme | 解锁特定主题 |
| 贡献点 | contribution_points | 增加贡献点 |

---

## 十二、火币收支明细

### 12.1 获取收支历史
```
GET /api/point-history?page=1&limit=20&type=earn
Authorization: Bearer <token>
```

**查询参数：**
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| page | number | 否 | 页码，默认1 |
| limit | number | 否 | 每页数量，默认20 |
| type | string | 否 | earn=收入 / spend=支出 / 不传=全部 |

**响应：**
```json
{
  "success": true,
  "history": [
    {
      "id": 1,
      "type": "earn",
      "amount": 10,
      "description": "发帖奖励",
      "created_at": "2024-01-01T00:00:00Z"
    },
    {
      "id": 2,
      "type": "spend",
      "amount": 50,
      "description": "赛事押注",
      "created_at": "2024-01-02T00:00:00Z"
    }
  ],
  "total": 100,
  "page": 1,
  "limit": 20
}
```

---

### 12.2 火币来源说明
| 来源 | 说明 |
|------|------|
| 发帖奖励 | 发布帖子获得 |
| 评论奖励 | 发表评论获得 |
| 赛事押注 | 押注获胜获得 |
| 兑换码 | 使用兑换码获得 |
| 商城购买 | 购买商品消耗 |
| 赛事押注扣除 | 押注时扣除 |

---

## 十三、安卓适配注意事项

### 13.1 Token 存储
- 登录成功后将 `token` 存储在 SharedPreferences 或 EncryptedSharedPreferences
- 每次请求在 Header 中携带 `Authorization: Bearer <token>`
- Token 过期时（收到 401）引导用户重新登录

### 13.2 图片加载
- 使用 Glide 或 Coil 加载图片
- 头像 URL 可能为 null，需要设置默认头像

### 13.3 分页加载
- 使用 RecyclerView + Paging 3 实现分页
- 监听滚动到底部自动加载更多

### 13.4 错误处理
```kotlin
// 通用错误处理
sealed class ApiResult<T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(val code: Int, val message: String) : ApiResult<Nothing>()
    object NetworkError : ApiResult<Nothing>()
}
```

### 13.5 WebSocket 实时通知
- 连接地址：`wss://your-domain.com/ws/notifications`
- 用于接收实时消息、赛事状态更新等

### 13.6 火币余额同步
- 每次涉及火币操作后（押注、打赏等），建议重新获取用户资料以更新余额显示

---

## 附录：赛制类型说明

| 赛制 | format 值 | 说明 |
|------|-----------|------|
| 单败淘汰 | single_elimination | 输一场即淘汰 |
| 双败淘汰 | double_elimination | 输两场才淘汰 |
| 单循环 | round_robin | 每人与其他所有人各打一场 |
| 瑞士制 | swiss | 固定轮数，按积分配对 |
| 小组赛+淘汰 | group_knockout | 先小组循环，再淘汰赛 |

## 附录：赛事状态说明

| 状态 | status 值 | 说明 |
|------|-----------|------|
| 报名中 | registration | 可报名参赛 |
| 进行中 | ongoing | 赛事进行中 |
| 已完成 | completed | 赛事已结束 |
| 已取消 | cancelled | 赛事已取消 |

## 附录：选手状态说明

| 状态 | status 值 | 说明 |
|------|-----------|------|
| 待确认 | pending | 已报名，等待管理员确认 |
| 已确认 | confirmed | 已确认参赛 |
| 活跃 | active | 比赛中 |
| 已淘汰 | eliminated | 已被淘汰 |
| 已退赛 | withdrawn | 主动退赛 |
