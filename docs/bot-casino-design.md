# AstrBot 赌场 / 股市经济系统 设计稿

> 目标：给 AstrBot 插件提供一整套"投注 + 交易"接口，把玩家手里的 **fire_coins（烬火币）** 以负期望的方式持续、稳定地回收，形成通缩压力。
> 状态：**设计待确认**（未实现）。已按反馈修订：保底机制（第十二章）、插件管理员权限（10.4）、去除 LLM 纯本地菜单（10.5 / 第十一章）。实现落地后同步 `docs/bot-casino-api.md`（对外接口文档）与 AGENTS.md。

---

## 一、设计目标与红线

| 维度 | 要求 |
|------|------|
| 消耗效率 | 活跃玩家日净消耗自身余额 3%~8%，重度玩家 20%+；系统整体日销毁 ≈ 流通量 5%~12% |
| 公平性 | 每一局/每一笔交易的真实期望 < 1（house edge 明示），不出现"正期望套利路径" |
| 不可刷 | 任何双账号对敲、脚本高频、跨接口拆单都无法盈利（数学上封死，非仅靠规则封） |
| 可审计 | 每一次扣币/派彩都落独立流水，可追溯到局号/成交号 |
| 可熔断 | 全局开关 + 日销毁上限，异常时一键停盘，不伤害站内其它业务 |
| 合规 | 纯虚拟币、不可充值兑换、不可提现；提供自愿"冷静期/游戏限额"自锁 |

**硬红线**：不引入借贷、不允许余额为负、不出现 fire_coins 与现实货币的双向兑换文案。

---

## 二、经济模型（为什么能"大量消耗"）

### 2.1 三条销毁管道

```
fire_coins 产出（广告/任务/兑换码/打赏/活动）
        │
        ├─► 管道A 投注负期望：E[返还] = stake × (1 - edge)   edge 2.7%~30%
        ├─► 管道B 交易手续费：买卖双边各 1.5%~3%，直接销毁
        └─► 管道C 结构性损失：AMM 恒定乘积 + 均值回归，往返交易必然亏损
                                   ↓
                          eco_stats.burned（累计销毁计数）

注入（受控、有上限，见第十二章）：救济筹码（≤ 日销毁额 20%，只能下注）
```

### 2.2 玩法期望表（默认参数，全部可在作用域参数 `eco_config_scope` 调整）

| 玩法 | 命中概率 | 赔率（含本金） | 返还率 | edge |
|------|---------|---------------|--------|------|
| 骰宝·大/小（3 骰，豹子通杀） | 48.61% | 2.0 | 97.2% | 2.78% |
| 骰宝·单/双（豹子通杀） | 48.61% | 2.0 | 97.2% | 2.78% |
| 骰宝·豹子（任一） | 2.78% | 31 | 86.1% | 13.9% |
| 骰宝·指定豹子 | 0.463% | 151 | 69.9% | 30.1% |
| 轮盘·单号（欧式 37 格） | 2.70% | 36 | 97.3% | 2.70% |
| 轮盘·红/黑 | 48.65% | 2.0 | 97.3% | 2.70% |
| 猜涨跌（下个 tick 涨/跌） | 50% | 1.9 | 95.0% | 5.00% |
| 赛马（6 马，单马独赢） | 16.67% | 5.5 | 91.7% | 8.33% |
| 21 点（6 副牌，庄 17 停牌 + 5% 台费） | 约 49.5% | — | 约 94.5% | 5.5% |
| 彩票（每日开奖，70% 返奖） | — | — | 70% | 30% |

> 说明：低 edge 玩法用于"长玩不疼"的引流，高 edge 玩法（豹子/彩票）承担主要回收。玩家体感是"刺激"，账本是"稳定失血"。

### 2.3 股市 / 虚拟币：AMM 恒定乘积（关键，天然封死对敲）

每个资产一个虚拟池 `(Q, S)`，价格 `p = Q / S`：

```
买入（花 q 火币，手续费 f）：
  q' = q × (1 - f)
  units = S - (Q × S) / (Q + q')        // x*y=k
  Q += q' ;  S -= units

卖出（卖 u 份）：
  q_out = Q - (Q × S) / (S + u)
  Q -= q_out ;  S += units ;  net = q_out × (1 - f)
```

推论（数学性质，不是规则约束）：

1. **往返必亏**：同价位买→卖，`q_out < q'`，再扣两次手续费，净损耗 ≥ 2f + 冲击成本。
2. **对敲无利**：A 小号拉盘 → 池子 Q 变大 S 变小，价格被推高但 A 自己已付出手续费；B 大号砸盘只能按衰减曲线取回，无法覆盖 A 的成本。
3. **操纵有上限**：`impact(q) = q / (Q + q)` 单调且收敛，池子越深冲击越小，单笔成本越高。

价格演化（每 tick，默认 5 分钟，惰性推进）：

```
p_t = Q_t / S_t                                  // AMM 决定
p_{t+1} = p_t × exp( k·ln(p_anchor/p_t) + σ·z )  // 均值回归 + 随机游走
p_anchor 缓慢漂移（stock 稳定，memecoin 漂移剧烈）
```

| 参数 | stock（概念股） | memecoin（模因币） |
|------|----------------|-------------------|
| 池子深度 Q0 | 500,000 | 50,000 |
| σ（每 tick 波动） | 0.6% | 4% |
| k（回归强度） | 0.35 | 0.10 |
| 手续费 f（单边） | 1.5% | 3.0% |
| rug 概率 | 0 | 0.05% /tick（价格 ×0.02，持仓归零） |
| 单用户持仓上限 | 池子 S 的 5% | 池子 S 的 3% |
| 单笔上限 | 20,000 币 | 5,000 币 |

### 2.4 目标销毁量测算（示例）

流通 200 万币、日活 100 人：

| 项 | 日交易额 | edge/费率 | 日销毁 |
|----|---------|-----------|--------|
| 投注（骰宝/轮盘，低 edge 引流） | 300 万 | 3.5% | 105,000 |
| 投注（豹子/彩票/赛马，高 edge） | 120 万 | 18% | 216,000 |
| 股市/币市交易 | 100 万 | 3% 双边 | 30,000 |
| 合计 | 520 万 | — | **≈351,000（17.5% 流通/日）** |

→ 默认参数偏激进，首版把全局 `daily_burn_cap` 设为流通量的 15%，超出后自动切换"冷却模式"（下注额上限腰斩），由管理端动态观察调参。

---

## 三、数据库设计

全部前缀 `eco_`，由 `src/lib/eco/tables.ts` 的 `ensureEcoTables()` 幂等创建（10s 防抖 + 行锁迁移，参照 `bot`/`sw_*` 的做法）。

```sql
-- 游戏与参数（管理端可改，热生效）
eco_config (
  key VARCHAR(64) PRIMARY KEY,
  value TEXT NOT NULL,          -- JSON
  updated_at TIMESTAMP DEFAULT NOW()
)

-- 账户档案：风控与自锁
eco_profiles (
  user_id INTEGER PRIMARY KEY,
  risk_score INTEGER DEFAULT 0,         -- 异常行为分（对敲/脚本）
  self_exclude_until TIMESTAMP,         -- 自愿冷静期
  daily_limit INTEGER DEFAULT 0,        -- 0=用全局默认
  total_wagered BIGINT DEFAULT 0,
  total_payout BIGINT DEFAULT 0,
  net_loss BIGINT DEFAULT 0,            -- 累计净亏损（= 系统净销毁来源）
  updated_at TIMESTAMP DEFAULT NOW()
)

-- 投注单（所有概率型玩法统一一张表）
eco_bets (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  game VARCHAR(24) NOT NULL,      -- dice|roulette|coinflip|horse|blackjack|lottery
  stake INTEGER NOT NULL,
  choice VARCHAR(32) NOT NULL,    -- 大/小/单/双/豹子/红/black/号码/马号...
  odds NUMERIC(8,3),              -- 结算时实际赔率
  payout INTEGER DEFAULT 0,       -- 含本金返还
  status VARCHAR(16) DEFAULT 'pending',   -- pending|won|lost|push|void
  state JSONB,                    -- 21点手牌、骰子点数等过程数据
  request_id VARCHAR(64),         -- 幂等键
  created_at TIMESTAMP DEFAULT NOW(),
  settled_at TIMESTAMP,
  UNIQUE(user_id, request_id)
)
CREATE INDEX idx_eco_bets_user ON eco_bets(user_id, created_at DESC);

-- 市场（股票 + 虚拟币统一 AMM）
eco_markets (
  id SERIAL PRIMARY KEY,
  code VARCHAR(24) UNIQUE NOT NULL,     -- FIRE / HBV / MCFT / DOGE2 ...
  name VARCHAR(64) NOT NULL,
  kind VARCHAR(16) NOT NULL,            -- stock | memecoin
  emoji VARCHAR(8),
  pool_quote NUMERIC(20,4) NOT NULL,    -- Q
  pool_token NUMERIC(24,8) NOT NULL,    -- S
  price NUMERIC(20,8) NOT NULL,         -- 冗余 = Q/S
  anchor NUMERIC(20,8) NOT NULL,        -- 均值回归锚
  sigma NUMERIC(8,5) NOT NULL,
  revert NUMERIC(8,5) NOT NULL,
  fee_rate NUMERIC(6,4) NOT NULL,
  rug_chance NUMERIC(8,6) DEFAULT 0,
  volume_24h NUMERIC(20,4) DEFAULT 0,
  last_tick_at TIMESTAMP NOT NULL DEFAULT NOW(),
  status VARCHAR(16) DEFAULT 'open',    -- open|halted|rug
  created_at TIMESTAMP DEFAULT NOW()
)

-- tick 历史（走势图用，保留最近 2000 条/市场，超量由清理任务删）
eco_market_ticks (
  id BIGSERIAL PRIMARY KEY,
  market_id INTEGER NOT NULL,
  price NUMERIC(20,8) NOT NULL,
  change_pct NUMERIC(10,4) NOT NULL,
  ticked_at TIMESTAMP DEFAULT NOW()
)

-- 持仓
eco_positions (
  user_id INTEGER NOT NULL,
  market_id INTEGER NOT NULL,
  units NUMERIC(24,8) NOT NULL DEFAULT 0,
  cost_quote NUMERIC(20,4) NOT NULL DEFAULT 0,   -- 累计投入（算均价/盈亏）
  realized_pnl NUMERIC(20,4) DEFAULT 0,
  updated_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY(user_id, market_id)
)

-- 成交明细
eco_trades (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  market_id INTEGER NOT NULL,
  side VARCHAR(4) NOT NULL,        -- buy | sell
  units NUMERIC(24,8) NOT NULL,
  price NUMERIC(20,8) NOT NULL,
  gross INTEGER NOT NULL,          -- 成交额（火币）
  fee INTEGER NOT NULL,            -- 手续费（销毁）
  net INTEGER NOT NULL,            -- 实际扣/加（火币）
  impact NUMERIC(8,5),
  request_id VARCHAR(64),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, request_id)
)

-- 彩票：轮次 + 票
eco_lottery_rounds (id SERIAL, round_no INT, status, pot INTEGER, winning_number INT, drawn_at)
eco_lottery_tickets (id BIGSERIAL, round_id INT, user_id INT, number INT, created_at)

-- 全局账本（对外可查的销毁计数器 + 每日汇总）
eco_stats (
  stat_date DATE PRIMARY KEY,
  wagered BIGINT DEFAULT 0,
  payout BIGINT DEFAULT 0,
  burned BIGINT DEFAULT 0,        -- 手续费 + 净输
  bets INTEGER DEFAULT 0,
  trades INTEGER DEFAULT 0
)

-- 日限额（按用户按日累计，防一夜爆仓/防脚本）
eco_daily (
  user_id INTEGER, stat_date DATE,
  wagered BIGINT DEFAULT 0,
  net_loss BIGINT DEFAULT 0,
  bets INT DEFAULT 0,
  PRIMARY KEY(user_id, stat_date)
)
```

同时双写 `point_histories`（`user_id, points, type='casino'|'market', reason`），让用户在网页端个人中心能看到扣币记录（列名以库内实际为准，实现时用 information_schema 自适应）。

---

## 四、API 契约（全部 `Authorization: Bearer BOT_API_KEY`）

统一前缀 `/api/bot/eco`，统一响应 `{success, data}` / `{success:false, code, message}`，全部 `export const dynamic = 'force-dynamic'`。

| # | 方法 | 路径 | 说明 |
|---|------|------|------|
| 1 | GET | `/api/bot/eco/wallet?platform=&platform_user_id=` | 余额 / 今日已投注 / 限额 / 进行中的 21 点手牌 / 自锁状态 |
| 2 | GET | `/api/bot/eco/games` | 玩法清单 + 当前赔率 + 限额（插件据此渲染帮助） |
| 3 | POST | `/api/bot/eco/bet` | 一次性结算类投注：`{game, stake, choice, request_id}` |
| 4 | POST | `/api/bot/eco/blackjack` | 21 点：`{action: deal\|hit\|stand, stake?, hand_id?}` |
| 5 | GET | `/api/bot/eco/lottery` | 当前轮次、奖池、剩余时间、我的票 |
| 6 | POST | `/api/bot/eco/lottery/buy` | 买票：`{count, number?}` |
| 7 | GET | `/api/bot/eco/market` | 全部行情（价格、24h 涨幅、成交量、状态） |
| 8 | GET | `/api/bot/eco/market/tick?code=` | 惰性推进行情并返回（插件定时播报/页面轮询） |
| 9 | POST | `/api/bot/eco/market/trade` | `{code, side, quote?\|units?, request_id}` |
| 10 | GET | `/api/bot/eco/portfolio` | 持仓 + 浮盈浮亏 + 已实现盈亏 + 净资产 |
| 11 | GET | `/api/bot/eco/leaderboard?type=loss\|profit\|wagered` | 富豪榜/亏损榜（社群传播用） |
| 12 | POST | `/api/bot/eco/self-exclude` | 自愿冷静期 `{hours}` |
| 13 | GET | `/api/bot/eco/relief?platform=&platform_user_id=` | 保底状态：可领/冷却/次数/筹码余额/微注剩余局数 |
| 14 | POST | `/api/bot/eco/relief` | 领取救济筹码（幂等） |
| 15 | GET | `/api/bot/eco/admin/params/schema` | 参数注册表（插件本地校验用，缓存 10 分钟） |
| 16 | GET/POST | `/api/bot/eco/admin/config` | 读/写作用域参数（插件管理员） |
| 17 | GET/POST | `/api/bot/eco/admin/*` | resolve / reset / audit / halt / relief/grant |


### 关键请求/响应示例

```jsonc
// POST /api/bot/eco/bet
{ "platform": "qq", "platform_user_id": "1008610086",
  "game": "dice", "stake": 500, "choice": "大", "request_id": "qq-1008610086-1726550000-1" }

// → 200
{ "success": true, "data": {
    "bet_id": 9182, "game": "dice", "choice": "大",
    "dice": [2,5,6], "sum": 13, "result": "大",
    "status": "won", "stake": 500, "odds": 2.0, "payout": 1000,
    "balance": 12480, "net": 500,
    "text": "🎲 2 + 5 + 6 = 13（大）\n你押【大】，赢了 +500 火币\n💰 余额：12,480"
}}
```

```jsonc
// POST /api/bot/eco/market/trade
{ "platform": "qq", "platform_user_id": "1008610086",
  "code": "DOGE2", "side": "buy", "quote": 1000, "request_id": "t-1726550001" }
// → 200
{ "success": true, "data": {
    "code": "DOGE2", "side": "buy", "units": 1932.8041, "price": 0.5123,
    "gross": 990, "fee": 30, "net": -1020, "impact": 0.0198,
    "price_after": 0.5225, "balance": 11460, "holding_units": 1932.8041,
    "text": "🟢 买入 DOGE2 1,932.8041 份 @ 0.5123\n手续费 30 火币（已销毁）\n💰 余额 11,460"
}}
```

### 错误码

`UNAUTHORIZED` `INVALID_BODY` `INVALID_PLATFORM` `INVALID_PLATFORM_USER` `NOT_BOUND` `RATE_LIMITED`
`INSUFFICIENT_BALANCE` `STAKE_TOO_SMALL` `STAKE_TOO_LARGE` `DAILY_LIMIT_REACHED` `COOLDOWN`
`INVALID_CHOICE` `GAME_CLOSED` `MARKET_NOT_FOUND` `MARKET_HALTED` `POSITION_LIMIT` `NO_POSITION`
`DUPLICATE_REQUEST` `SELF_EXCLUDED` `BANNED` `AEGIS_RESTRICTED` `EMERGENCY_HALTED`

---

## 五、并发 / 一致性方案

**扣款（唯一写法，绝不先 SELECT 再 UPDATE）**

```sql
UPDATE users SET fire_coins = fire_coins - ${stake}
WHERE id = ${uid} AND fire_coins >= ${stake}
RETURNING fire_coins;
-- rows=0 → INSUFFICIENT_BALANCE（不存在超扣窗口）
```

**结算幂等**

```sql
UPDATE eco_bets SET status='settled', payout=${p}, odds=${o}, settled_at=NOW()
WHERE id=${bid} AND status='pending' RETURNING id;
-- rows=0 → 已结算过，直接返回原结果（重放安全）
```

**市场 tick 并发**：`SELECT ... FROM eco_markets WHERE id=? FOR UPDATE`（同一事务内推进+落 tick），或用 `last_tick_at` 条件更新抢占（`UPDATE ... WHERE last_tick_at = ${old}` 抢到才推进，抢不到重读）。惰性推进上限 `maxCatchupTicks = 12`，防止长期无人访问后一次算几百 tick。

**幂等键**：插件每次请求带 `request_id`（`平台-平台号-时间戳-序号`），`UNIQUE(user_id, request_id)` 冲突 → 返回首次结果，不重复扣款。

---

## 六、风控与反作弊

| 风险 | 处置 |
|------|------|
| 脚本高频 | `checkBotRate`（账号 30/分、接口 60/分）+ 投注冷却 3s + 交易冷却 10s |
| 一夜输光 | 单注 ≤ min(余额 × 30%, 全局上限)；日投注额上限 = max(20,000, 余额 × 20) |
| 拆单绕过 | 日限额与持仓上限按累计值校验，不吃单笔 |
| 双账号对敲 | AMM 数学封死（往返必亏），外加同 IP/同设备行为分（risk_score ≥10 自动降额，≥20 暂停交易） |
| 刷币后套现 | 销毁只出不进：所有手续费/输币不再回流任何用户（彩票返奖池单独核算，30% 直接销毁） |
| 成瘾/舆情 | `/api/bot/eco/self-exclude` 自愿冷静期 1~168 小时；群内每次亏损 >50% 余额时附一句"理性娱乐"提示；管理端可全局停盘 |
| AEGIS 联动 | 新增 2 个功能键 `casino_bet` / `market_trade`，进 `guardFeature` 检查，可被处罚封禁 |
| 审计 | `eco_bets` / `eco_trades` / `eco_stats` 三处落账 + `point_histories` 双写 |
| 保底滥用 | 救济只能用筹码、单次入账封顶、日预算 + 同 IP 多账号检测（见第十二章）；硬约束"日救济 ≤ 当日销毁额 20%"，净销毁始终为正 |


**熔断**：`eco_config.emergency_halt=true` → 所有写接口返回 `EMERGENCY_HALTED`；`daily_burn_cap` 触顶 → 单注上限自动腰斩（冷却模式），次日恢复。

---

## 七、服务端代码结构

```
src/lib/eco/
├── tables.ts        ensureEcoTables()（含 eco_config_scope / eco_relief_claims / eco_admin_audit）+ 迁移行锁 + 种子
├── config.ts        参数注册表 PARAM_REGISTRY + 三级作用域解析 resolve(user, group) + 60s 缓存 + version 失效
├── admin.ts         插件管理员判定（ECO_ADMIN_PLATFORM_IDS / eco_admin_accounts）、L1/L2 危险级、confirm_token、审计写入
├── wallet.ts        原子扣款/加款、流水双写、日限额、自锁校验、筹码优先扣减
├── relief.ts        救济筹码发放（频次/冷却/日预算/净销毁校验）、微注档、过期清理
├── rng.ts           加密安全随机（crypto.randomInt）+ 可复现种子（审计用）
├── games/
│   ├── dice.ts      3 骰：大/小/单/双/豹子
│   ├── roulette.ts  欧式轮盘
│   ├── coinflip.ts  猜涨跌（挂最近 tick）
│   ├── horse.ts     赛马
│   ├── blackjack.ts 状态机（deal/hit/stand，state JSONB）
│   └── lottery.ts   轮次/奖池/开奖
├── market/
│   ├── amm.ts       恒定乘积买卖 + 冲击 + 手续费
│   ├── tick.ts      惰性推进 + 均值回归 + rug
│   └── quote.ts     持仓估值 / 盈亏
└── geo.ts           （可选）地区/节流策略

src/app/api/bot/eco/
├── wallet/route.ts  games/route.ts  bet/route.ts  blackjack/route.ts
├── lottery/route.ts lottery/buy/route.ts
├── market/route.ts  market/tick/route.ts  market/trade/route.ts
├── portfolio/route.ts  leaderboard/route.ts  self-exclude/route.ts
├── relief/route.ts
├── admin/params/schema/route.ts  admin/config/route.ts  admin/config/resolve/route.ts
├── admin/config/reset/route.ts   admin/audit/route.ts   admin/halt/route.ts  admin/relief/grant/route.ts
└── lib/handler.ts   统一鉴权（verifyBotKey→platform 校验→resolveBinding→AEGIS→限流；管理员通道额外走 requireEcoAdmin）
```

可选（P1）：网页端 `/casino` 页面（余额、行情 K 线、个人战绩），复用同一批 API（走用户 JWT 版本）。

---

## 八、AstrBot 插件设计

目录（独立仓库或 `skill/astrbot_plugin_forum_casino/`）：

```
astrbot_plugin_forum_casino/
├── main.py              Star 继承；注册指令；消息渲染
├── metadata.yaml        name/desc/version/author/repo
├── _conf_schema.json    配置：base_url / bot_api_key / 群白名单 / 播报开关
├── requirements.txt     aiohttp
├── core/
│   ├── client.py        HTTP 封装：UA、X-Client-Type、Bearer、重试、错误码→中文
│   ├── render.py        结果文本模板（纯文本，禁 markdown 包裹关键数字）
│   └── state.py         每用户节流、进行中手牌、request_id 生成
├── handlers/
│   ├── wallet.py        钱包 / 每日限额 / 冷静期
│   ├── casino.py        赌 / 骰 / 轮盘 / 赛马 / 21点 / 彩票
│   ├── market.py        行情 / 买 / 卖 / 持仓 / 身价榜
│   └── broadcast.py     定时播报（APScheduler，默认 10 分钟，可关）
└── README.md            指令表 + 部署 + 常见错误
```

### 指令表（群内）

| 指令 | 说明 |
|------|------|
| `/钱包` | 余额、今日已投注、剩余额度、进行中手牌 |
| `/赌 500 大` | 骰宝大小（简写 `/赌 500 d`） |
| `/赌 100 单` / `/赌 100 双` | 单双 |
| `/赌 50 豹子` / `/赌 10 三个六` | 高赔率玩法 |
| `/轮盘 100 红` / `/轮盘 100 17` | 轮盘 |
| `/赛马 200 3` | 押 3 号马 |
| `/21点 300` → `/要牌` `/停牌` | 21 点会话（60s 超时自动停牌） |
| `/彩票 5` / `/彩票 5 幸运数字` | 买票 |
| `/行情` | 全部资产价格 + 24h 涨跌 |
| `/买 DOGE2 1000` / `/卖 DOGE2 全部` | 交易 |
| `/持仓` | 我的持仓与盈亏 |
| `/身价榜` / `/亏损榜` | 排行榜 |
| `/冷静 24` | 自我锁定 24 小时 |

### 插件侧注意（复用现有踩坑经验）

1. 请求头必须 `User-Agent: AstrBot-Casino/1.0 (Forum-Eco)` + `X-Client-Type: software`，否则网关 `BOT_DETECTED`。
2. 关键数字/链接**纯文本独立成行**，不要用 markdown，避免 QQ 截断。
3. 只依赖服务端结算结果渲染，**插件不做任何概率计算**（防篡改，也便于统一调整参数）。
4. 每次请求带 `request_id`，网络重试不会重复下注。
5. 未绑定用户提示走绑定流程（复用 `bind-request`）。
6. 群内结果消息 @ 发起人，亏损 >50% 余额时追加"理性娱乐"提示。

---

## 九、实施阶段

| 阶段 | 内容 | 交付 |
|------|------|------|
| P0 | `ensureEcoTables` + 钱包/限额/自锁 + **破产保底（救济筹码 + 微注档）** + 骰宝（大小单双豹子）+ 轮盘 + 猜涨跌 + AMM 行情/买卖/持仓 + 排行榜 + **参数作用域与插件管理员调参** + **本地菜单与 7 章教程** + AEGIS 两个功能键 + 全量 curl 冒烟 + `docs/bot-casino-api.md` + AstrBot 插件（菜单/教程/钱包/赌/行情/买卖/持仓/救济/管理） | 可用闭环 |
| P1 | 21 点状态机、彩票奖池滚存、赛马、memecoin rug、自定义组作用域、日销毁熔断调参面板、群内定时播报、回归礼 | 玩法完整 |
| P2 | 网页端 `/casino`（行情图表、战绩、冷静期入口）、成就与称号、赛季重置/赛季榜、QQ 按钮组件 | 生态 |

**验证方式**：`test_run` 覆盖 16 个接口（含非法参数、余额不足、重复 request_id、并发双花、tick 惰性推进、rug 分支、救济冷却/日预算触顶、参数越界与 L2 确认码）；数值回归脚本模拟 10 万局，核对实际返还率与理论 edge 偏差 < 0.5%；另跑"净销毁为正"校验（模拟 1000 用户 30 天，含救济，确认 burned > relief injected）。


---

## 十、参数作用域：单人 / 多人 / 整体 + 自定义

### 10.1 作用域模型（三级继承 + 自定义）

```
defaults（代码内置安全值）
   └─ global（整体，全站默认参数）           scope_type='global'
        └─ group（多人，平台群 或 自定义组）   scope_type='group'
             └─ user（单人，平台账号）         scope_type='user'
```

**解析规则**：`resolve(user, group)` = merge(defaults, global, group, user)，右侧覆盖左侧；同类多组命中时按 `priority` 降序（自定义组可设优先级，默认 0，平台群默认 10）。
返回时附**来源标注**，管理员能看清"这条限额到底是谁设的"：

```jsonc
{ "params": { "casino.daily_wager_limit": 50000, "dice.odds_big": 2.0 },
  "sources": { "casino.daily_wager_limit": "user:qq:1008610086",
               "dice.odds_big": "global" } }
```

**"多人"三种落地方式**（都要支持，覆盖不同运营场景）：

| 方式 | scope_key | 场景 |
|------|-----------|------|
| 平台群 | `qq:783214905` | 某个 QQ 群内所有人共享同一套参数（群主/代理运营） |
| 自定义组 | `grp:7`（`eco_groups` 表） | 跨群批量：VIP 组给更高限额、黑名单组进入冷场模式 |
| 批量目标 | 一次调用传 `targets[]` | 临时给 5 个用户逐个下发（内部展开成多条 user scope） |

**支持自定义参数**：
- 注册表内参数（`PARAM_REGISTRY`）有类型/区间/默认值，服务端强校验并 clamp；
- 自定义参数统一走 `custom.*` 命名空间（如 `custom.spring_festival_multiplier=1.5`），值可为任意 JSON，**不参与结算计算**，仅供插件/活动/前端读取——这样"自定义"不会变成绕过概率约束的后门；
- 允许管理员自己新增 key（首次写入自动入 `eco_param_meta`，标记 owner/说明），从此可在菜单里按 key 调。

### 10.2 参数注册表（节选，首版约 30 项）

| key | 类型 / 区间 | 默认 | 说明 |
|-----|------------|------|------|
| `casino.enabled` | bool | true | 赌场总开关 |
| `casino.min_stake` | int 10~10000 | 50 | 最低注 |
| `casino.max_stake_ratio` | num 0.02~0.5 | 0.3 | 单注 ≤ 余额比例 |
| `casino.max_stake_abs` | int 100~200000 | 20000 | 单注绝对上限 |
| `casino.daily_wager_limit` | int 0~∞ | 200000 | 日投注总额上限（0=不限） |
| `casino.cooldown_sec` | int 0~60 | 3 | 投注冷却 |
| `dice.odds_big` / `dice.odds_leopard` / `dice.odds_triple6` | num | 2.0 / 31 / 151 | 赔率（含本金） |
| `roulette.odds_number` | num 30~40 | 36 | 单号赔率 |
| `coinflip.odds` | num 1.5~2.0 | 1.9 | 猜涨跌赔率 |
| `blackjack.fee_rate` | num 0~0.15 | 0.05 | 台费 |
| `lottery.ticket_price` / `lottery.payout_ratio` | int / num | 100 / 0.7 | 彩票 |
| `market.fee_rate_stock` / `market.fee_rate_meme` | num 0~0.1 | 0.015 / 0.03 | 交易手续费 |
| `market.sigma_stock` / `market.sigma_meme` | num 0~0.1 | 0.006 / 0.04 | 波动率 |
| `market.rug_chance` | num 0~0.01 | 0.0005 | 归零概率 |
| `market.position_limit_ratio` | num 0.001~0.1 | 0.05 | 单用户持仓上限（占池子） |
| `market.tick_interval_sec` | int 60~3600 | 300 | tick 间隔 |
| `limits.daily_burn_cap_ratio` | num 0~0.3 | 0.15 | 日销毁熔断线（占流通） |
| `limits.self_exclude_max_hours` | int 24~720 | 168 | 冷静期上限 |
| `custom.*` | any | — | 自定义扩展，不参与结算 |

### 10.3 新增表

```sql
-- 作用域参数（唯一生效来源）
eco_config_scope (
  id SERIAL PRIMARY KEY,
  scope_type VARCHAR(8) NOT NULL,     -- global | group | user
  scope_key VARCHAR(64) NOT NULL,     -- 'global' | 'qq:783214905' | 'grp:7' | 'qq:1008610086'
  params JSONB NOT NULL,
  priority INT DEFAULT 0,
  expires_at TIMESTAMP,               -- 到期自动失效（临时活动参数）
  note VARCHAR(200),
  updated_by VARCHAR(128),            -- 操作人（平台:账号）
  version INT DEFAULT 1,              -- 递增，用于缓存失效
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(scope_type, scope_key)
)

-- 自定义用户组（多人批量）
eco_groups (id SERIAL, name VARCHAR(64) UNIQUE, note TEXT, created_by VARCHAR(128), created_at TIMESTAMP)
eco_group_members (group_id INT, platform VARCHAR(32), platform_user_id VARCHAR(128), added_at TIMESTAMP, PRIMARY KEY(group_id, platform, platform_user_id))

-- 管理员操作审计（不可变）
eco_admin_audit (
  id BIGSERIAL PRIMARY KEY,
  actor VARCHAR(128) NOT NULL,        -- qq:10001
  source VARCHAR(16) NOT NULL,        -- nl | cmd | web
  action VARCHAR(24) NOT NULL,        -- set | reset | halt | resume | grant
  scope_type VARCHAR(8), scope_key VARCHAR(64),
  before JSONB, after JSONB, diff JSONB,
  request_text TEXT,                  -- 自然语言原文（AI 通道）
  created_at TIMESTAMP DEFAULT NOW()
)

-- 参数元信息（自定义 key 的说明/归属）
eco_param_meta (key VARCHAR(64) PRIMARY KEY, type VARCHAR(16), min_val NUMERIC, max_val NUMERIC, description VARCHAR(200), owner VARCHAR(128), custom BOOLEAN DEFAULT FALSE)
```

**生效与快照**：读取走 60s 内存缓存 + `version`/`updated_at` 校验；**结算时把生效参数快照写入 `eco_bets.params_snapshot`**，事后调参不影响历史对局审计。

### 10.4 新增 API（管理员通道）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/bot/eco/admin/params/schema` | 参数注册表（key/类型/区间/默认值/危险级），供插件**本地校验**，缓存 10 分钟 |
| GET | `/api/bot/eco/admin/config?scope_type=&scope_key=` | 读某作用域显式配置 + 解析后的生效值 |
| GET | `/api/bot/eco/admin/config/resolve?platform=&platform_user_id=&group_id=` | 生效值 + 来源标注（菜单展示"改前→改后"用） |
| POST | `/api/bot/eco/admin/config` | 写参数：`{scope_type, scope_key, targets?, params, expires_in?, note, confirm_token?, dry_run?}` |
| POST | `/api/bot/eco/admin/config/reset` | 删除/回滚某作用域（或单 key） |
| GET | `/api/bot/eco/admin/audit?limit=50` | 审计流水 |
| POST | `/api/bot/eco/admin/halt` | 全局停盘 / 恢复（L2 危险） |
| POST | `/api/bot/eco/admin/relief/grant` | 手动补发救济（补偿误操作/活动，L2） |

`dry_run=true` 返回 `{will_change: {...before→after}, warnings}`，供插件在确认前展示。

**管理员判定：只认"插件管理员"，与论坛管理员体系完全解耦（不查 `ADMIN_EMAILS`）**

| # | 条件 |
|---|------|
| 1 | 请求携带 `BOT_API_KEY` |
| 2 | `platform_user_id` ∈ `ECO_ADMIN_PLATFORM_IDS`（env，逗号分隔，部署时配置）或命中 `eco_admin_accounts` 表（运维免重启追加） |
| 3 | 该平台账号**已绑定**论坛用户（仅用于审计可追溯：`actor=qq:10001 → userId=7`，不要求该用户是论坛管理员） |
| 4 | 请求来自**私聊**（AstrBot 侧 `group_id` 为空） |

**权限边界（插件管理员只能管经济系统，越界一律 403 `OUT_OF_SCOPE`）**

| 允许 | 禁止 |
|------|------|
| 读/写经济参数、停盘恢复、发救济、查审计 | 封号/禁言/删帖/改用户资料 |
| 查用户的余额、投注与持仓（脱敏，不含 email） | 查看用户邮箱、密码、私信内容 |
| 手动调账仅限 `relief` 用途（有上限、有审计） | 直接给任意用户加分（必须走 `eco_admin_audit` + 理由 + 上限） |

管理命令**只在私聊生效**；群里发管理命令回一句"参数调整请私聊我"（不暴露菜单细节）。

### 10.5 参数调整通道（无 LLM，纯本地菜单 + 固定语法）

**本插件不接入任何大模型**：所有菜单、校验、diff、确认码都由插件本地生成，服务端只做权威校验与落库。

```
管理员私聊 → /调参
┌─────────────────────────────┐
│ 🛡 参数管理                  │
│ 1 单人     2 平台群          │
│ 3 自定义组 4 全局            │
│ 5 查看生效值  6 审计  7 停盘 │
│ 回复编号 ｜ 或用快捷语法       │
└─────────────────────────────┘
  ↓ 选 1 → "请输入平台账号（qq:1008610086）或 @某人"
  ↓ 显示该用户可调参数（按注册表分页，含当前值/区间/危险级标记）
  ↓ 选参数 → "请输入新值（当前 200000，区间 0~2000000）"
  ↓ 插件**本地**按注册表校验类型与区间（不通过直接本地报错，不发请求）
  ↓ 展示 diff + 4 位确认码（本地生成，绑定参数哈希）
  ↓ 回复 "确认 4821" → 插件 POST /admin/config
服务端：白名单 → 区间 clamp → 写库 → 审计 → 返回 after + diff
```

**快捷语法（老手一条命令完成，服务端/插件都按同一套语法解析）**：

```
/调参 user qq:1008610086 casino.daily_wager_limit 50000 24h
/调参 group qq:783214905 casino.max_stake_ratio 0.2
/调参 global market.fee_rate_meme 0.035
/调参 reset user qq:1008610086 casino.daily_wager_limit
/查参 user qq:1008610086        → 生效值 + 来源
/停盘 /恢复                     → L2，需确认码
/救济 qq:1008610086 200         → L2 手动补发
```

**本地校验的实现依据**：插件启动时拉 `GET /api/bot/eco/admin/params/schema`（约 30~40 项，KB 级），缓存到本地文件 `data/param_schema.json`；拉取失败用包内兜底快照。校验规则（类型、min/max、危险级、单位 `24h`/`0.035`/`true`）全部来自 schema，**不在插件里硬编码数值区间**——服务端改区间，插件下次刷新即同步。

**防误操作（无 LLM 后的四条硬规则）**：

| 项 | 做法 |
|----|------|
| 作用域必选 | 菜单第一层就是"单人/群/组/全局"，不存在隐式默认；快捷语法缺 scope 直接语法错误 |
| 危险分级 | L1（限额/开关/冷却/到期）确认一次；L2（赔率/手续费/rug/销毁上限/停盘/救济）**必须**输入确认码，且确认码绑定参数哈希 |
| 全局提示 | 选"4 全局"时先回显一句"⚠️ 这将影响所有玩家（当前影响 N 人）"，需再确认一次 |
| 审计 | `eco_admin_audit` 记录 `source=cmd`、原始命令文本、before/after diff、操作人平台号；不可删 |

**为什么去掉 LLM**：本地固定语法/菜单的误操作面更小、零推理成本、断网可用、审计里能拿到"原始命令"而不是"模型解释"，也避免模型把 `5000` 理解成 `50000`。

---

## 十一、插件输出：菜单化 + 教程体系（全本地渲染，无 LLM）

### 11.1 主菜单（`/eco` 或 `/经济`）

```
🔥 烬火经济中心                 💰 12,480

🎰 赌场
 1 骰宝 · 大小单双豹子      2 轮盘
 3 猜涨跌（1.9 倍）         4 赛马
 5 21 点                    6 每日彩票

📈 市场
 7 行情                     8 买入 / 卖出
 9 我的持仓

👛 我的
 10 钱包 · 限额 · 冷静期     11 排行榜
 12 📖 教程（新手必看）
 13 🆘 破产保底（领救济）

回复编号进入 ｜ 直接玩：/赌 500 大
🛡 管理（仅管理员私聊下发）
```

- **纯本地渲染**：菜单模板写在插件包内（`core/menu.py` 常量），不经过任何模型；数字（余额/赔率/限额/开关）由插件调普通 HTTP 接口拉取后填充，缓存 5 分钟；
- 接口不可用时用本地兜底文案（"行情暂不可用，稍后再试"），**绝不**因为后端抖动导致菜单发不出来；
- 子菜单（示例骰宝）：当前赔率表 + 3 条示例指令 + `返回菜单`；
- 交互兼容：编号（`1`）、关键词（`赌场`）、指令（`/赌 500 大`）三种入口都能用；管理区块对非管理员**不下发**；
- 可选增强（P1）：QQ 官方机器人按钮/键盘组件，文本菜单仍保底。

### 11.2 教程体系（7 章，本地模板 + 实时数值注入）

| 章节 | 内容 | 动态注入 |
|------|------|---------|
| 1 三分钟上手 | 绑定 → 领救济 → 第一注 → 看结果 | 当前余额、救济额度 |
| 2 骰宝规则 | 大/小/单/双/豹子判定、豹子通杀说明、示例 | 实时赔率 |
| 3 轮盘与赛马 | 37 格、红黑、单号；6 马独赢 | 实时赔率 |
| 4 21 点策略 | 庄 17 停牌、要牌/停牌、台费、简易策略表 | 台费率 |
| 5 股市与币市 | AMM 是什么、为什么往返必亏、手续费、rug 风险 | 手续费/波动参数 |
| 6 风险与限额 | 单注上限、日限额、冷却、冷静期怎么用 | 当前生效限额 |
| 7 破产保底与常见问题 | 救济怎么领、为什么领不了、错误码速查 | 救济冷却/次数 |

- 正文模板在插件包内 `docs/ch*.md`（纯文本，下发前做占位符替换 `{odds.dice_big}` `{limit.daily}`）；
- 数值来源：`GET /api/bot/eco/games`（赔率/限额/开关）+ `GET /api/bot/eco/relief`（救济状态），均缓存 5 分钟；
- 离线兜底：用包内 `defaults.json` 的默认值渲染，并在页脚标注"参数可能已调整，以实际结算为准"；
- `/教程 5` 直跳章节，`下一页/上一页` 翻页，`返回菜单` 回到主菜单；
- 首次交互（新用户第一次发 `/eco`）自动附一句"回复 12 看教程"；亏损 >50% 余额时追加"理性娱乐，可用 `/冷静 24` 自锁，也可 `/救济` 领保底"。

### 11.3 插件目录增补

```
astrbot_plugin_forum_casino/
├── core/
│   ├── menu.py         菜单模板与渲染（纯本地常量 + 数值填充）
│   ├── docs.py         教程模板渲染（本地 md + 占位符替换 + 离线兜底）
│   ├── schema.py       参数注册表缓存与本地校验（拉 /admin/params/schema）
│   ├── session.py      管理员/玩家交互状态机（会话 60s 超时）
│   └── render.py       结果卡片（纯文本，关键数字独立成行）
├── data/
│   ├── param_schema.json   参数注册表本地快照（兜底）
│   └── defaults.json       赔率/限额默认值快照（兜底）
├── handlers/
│   ├── menu.py         /eco、编号跳转、返回
│   ├── docs.py         /教程 [n]、翻页
│   ├── casino.py       赌 / 骰 / 轮盘 / 赛马 / 21点 / 彩票
│   ├── market.py       行情 / 买 / 卖 / 持仓 / 身价榜
│   ├── relief.py       /救济、救济状态
│   └── admin.py        /调参 /查参 /确认 /审计 /停盘 /救济（仅私聊 + 白名单）
└── docs/ch1.md ~ ch7.md    教程正文模板
```

**插件里没有 `nlu.py`、没有任何模型调用**：菜单跳转靠编号映射，参数靠固定语法 + schema 校验，全部确定性逻辑。

---

## 十二、🔥币保底机制（赌完 / 配完）

### 12.1 两种"玩不下去"的场景

| 场景 | 玩家感受 | 不加保底的后果 |
|------|---------|---------------|
| **赌完**：余额 < 阈值（默认 100） | "没了，玩不了了" | 直接退出插件，永久流失 |
| **配完**：当日投注额度用尽 / 触及日限额 | "今天不能玩了" | 当天流失，次日也未必回来 |

保底的目标不是"送钱"，而是**把玩家留在牌桌边**：给的是**只能下注的救济筹码**，赢了才可能有一点进余额，长期期望仍为负。

### 12.2 救济筹码（不是直接发 fire_coins）

为什么不直接加余额：直接加币可被转出/打赏/囤积，等于开了一个刷币通道。用**专用筹码**封住出口：

| 规则 | 值（默认，可调） |
|------|-----------------|
| 触发条件 | `fire_coins < relief.threshold`（100）且当日/当周/当月次数未用完 |
| 发放额度 | 300 筹码（新用户首贷 500） |
| 有效期 | 24 小时（过期作废，防囤积） |
| 冷却 | 8 小时 |
| 频次上限 | 日 1 次 / 周 3 次 / 月 8 次 |
| 用途 | **只能用于 eco 玩法下注**，不可打赏、不可购买、不可转让、不计入排行榜身价 |
| 结算 | 赢了先扣筹码本金，净盈利（payout − stake）进余额，**单次入账封顶 1000**；输了筹码消失 |
| 优先级 | 下注时优先消耗筹码，不足部分用余额 |

**数学效果**：300 筹码按 2.78% edge 玩，长期净损耗 ≈ 8.3 币/次领；但体感是"我还能玩"。极端搏豹子（edge 30%）时 300 筹码期望只剩 210，系统不吃亏。

### 12.3 "配完"保底：微注档

日投注额度用尽后不锁死，给一个**不受日限额约束的微注档**：

- 单注 ≤ `relief.micro_stake`（默认 50）
- 每日 `relief.micro_rounds`（默认 5 局）
- 赔率与正常完全一致（仍是负期望），只是把"今天彻底不能玩"变成"还能摸两把"
- 提示语："今日大额额度已用完，还可玩 5 局微注（≤50）"

### 12.4 回归礼（可选 P1）

连续 72 小时未参与且余额 < 100 → 一次性 500 筹码回归礼，避免"输光就没理由回来"。

### 12.5 反滥用与净销毁校验

| 风险 | 处置 |
|------|------|
| 多账号套保底 | 同一 IP / 设备领救济 ≥3 个账号 → `risk_score +2`，第 4 个起拒发 |
| 筹码套现 | 筹码不进入余额、不可转让、单次入账封顶 1000 |
| 救济变成主要收入 | 日救济总额 ≤ `relief.daily_budget_ratio`（流通量 0.5%）触顶即停发，返回 `RELIEF_EXHAUSTED` |
| 破坏通缩 | 硬约束：**日救济总额 ≤ 当日销毁额的 20%**（`burned_today` 实时对比），净销毁始终为正 |
| 刷次数 | 次数按自然日（Asia/Shanghai）与自然周结算，DB 侧统计，不吃客户端时间 |

### 12.6 表与字段增补

```sql
-- 救济领取流水（审计 + 频次统计）
eco_relief_claims (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  kind VARCHAR(16) NOT NULL,        -- initial | bankrupt | micro | return | admin
  chips INTEGER NOT NULL,
  balance_before INTEGER NOT NULL,
  expires_at TIMESTAMP,
  source VARCHAR(16) DEFAULT 'bot', -- bot | admin
  note VARCHAR(200),
  created_at TIMESTAMP DEFAULT NOW()
)
CREATE INDEX idx_eco_relief_user ON eco_relief_claims(user_id, created_at DESC);

-- eco_profiles 增列
ALTER TABLE eco_profiles ADD COLUMN relief_chips INTEGER DEFAULT 0;
ALTER TABLE eco_profiles ADD COLUMN relief_expires_at TIMESTAMP;
ALTER TABLE eco_profiles ADD COLUMN relief_last_at TIMESTAMP;
ALTER TABLE eco_profiles ADD COLUMN micro_used_today INTEGER DEFAULT 0;
```

### 12.7 参数项（并入注册表）

| key | 默认 | 说明 |
|-----|------|------|
| `relief.enabled` | true | 保底总开关 |
| `relief.threshold` | 100 | 触发余额阈值 |
| `relief.amount` | 300 | 单次筹码额度 |
| `relief.newbie_amount` | 500 | 首次额度 |
| `relief.cooldown_hours` | 8 | 冷却 |
| `relief.daily_max` / `weekly_max` / `monthly_max` | 1 / 3 / 8 | 频次 |
| `relief.chip_ttl_hours` | 24 | 筹码有效期 |
| `relief.max_payout` | 1000 | 单次入账封顶 |
| `relief.daily_budget_ratio` | 0.005 | 日救济预算（占流通） |
| `relief.micro_stake` / `micro_rounds` | 50 / 5 | 微注档 |
| `relief.return_gift_chips` | 500 | 回归礼（0=关闭） |

### 12.8 API 增补

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/bot/eco/relief?platform=&platform_user_id=` | 是否可领、冷却剩余、本周/本月剩余次数、当前筹码余额与过期时间、微注剩余局数 |
| POST | `/api/bot/eco/relief` | 领取救济（幂等：冷却期内重复调用返回原状态，不重复发） |

**新增错误码**：`RELIEF_COOLDOWN`（附剩余小时）、`RELIEF_LIMIT`（次数用尽）、`RELIEF_NOT_NEEDED`（余额高于阈值）、`RELIEF_EXHAUSTED`（当日预算触顶）、`MICRO_LIMIT`（微注局数用尽）。

### 12.9 玩家侧文案（本地渲染）

```
🆘 破产保底
余额 42 🔥 已低于保底线 100

可领：300 救济筹码（24h 内有效，仅能下注）
      赢了净收益入账，单次最多 1000
今日额度 1/1 ｜ 下次可领 8 小时后

回复 /救济 领取
```

---

## 十三、需要你确认的决策点

1. **消耗强度**：默认日销毁上限设流通量 15%（偏激进）还是 8%（温和）？
2. **玩法范围**：P0 是否包含 21 点与彩票（工作量大头），还是先只做即时结算类（骰宝/轮盘/猜涨跌/股市）？
3. **是否需要网页端 UI**：只在 QQ 群玩，还是同时要 `/casino` 网页（带 K 线）？
4. **是否允许股票做空/杠杆**：本设计明确不做（避免负债与爆仓争议），确认？
5. **插件归属**：放在本仓库 `skill/` 下，还是单独仓库/直接给你 zip 包？
6. **合规文案**：群内是否显示"虚拟币、不可兑换"声明（建议显示）。
7. **保底形态**：确认用"救济筹码"（只能下注、赢了才入账、单次封顶 1000）而不是直接给 fire_coins？
8. **保底力度**：单次 300 筹码 / 日 1 次 / 周 3 次 / 8 小时冷却，这个频率够不够？（怕太宽松被当日常收入，也怕太紧玩家还是流失）
9. **是否保留微注档**：日限额用尽后每天还能玩 5 局 ≤50 的微注，要还是不要？
10. **插件管理员名单**：有哪些 QQ 号需要进 `ECO_ADMIN_PLATFORM_IDS`（给我一串号即可，部署时写 env）；是否同时需要"运维免重启追加"的 `eco_admin_accounts` 表？

已确定项（不再询问）：参数作用域三级继承 + `custom.*`；管理员 = 插件管理员（与论坛 ADMIN_EMAILS 解耦）；无 LLM、纯本地菜单与固定语法调参；菜单/教程本地渲染 + 数值 HTTP 注入。

