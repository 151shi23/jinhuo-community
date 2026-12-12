# Minecraft 模组联动 API 文档

> 一句话定位：面向 Minecraft 模组与论坛插件开发者，说明模组如何通过 HTTP 接口完成账号绑定、任务注册、进度上报，以及论坛端如何生成绑定码与发放奖励。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 适用范围 | 游戏侧数据接口（模组调用）与论坛侧接口（JWT 调用）共 7 个对外接口，覆盖绑定、任务、进度与奖励发放 |
| 更新日期 | 2026-12-12 |

## 1. 概述

本接口用于把 Minecraft 游戏内的玩家行为与论坛的社区激励体系打通：

1. **账号绑定**：玩家在论坛生成一次性绑定码，在游戏内输入后由模组调用绑定接口，换取持久化 API Key。
2. **任务注册**：模组启动时把自定义任务（成就 / 目标）注册到服务端，按 `mod_id + task_key` 幂等。
3. **进度上报**：模组检测到玩家行为后上报任务进度，服务端判断任务是否完成。
4. **奖励领取**：任务完成后，玩家回到论坛端领取奖励。

### 核心概念

| 概念 | 说明 |
|------|------|
| **绑定码**（`mb_` 前缀） | 一次性凭证，用户在论坛生成后在游戏内输入完成绑定 |
| **API Key**（`mc_` 前缀） | 持久化密钥，绑定成功后返回，模组保存后用于后续所有接口调用 |
| **任务** | 模组自定义的成就 / 目标，玩家完成后可回论坛领取奖励 |
| **进度** | 模组上报的玩家任务完成情况 |

## 2. 基础信息

| 项目 | 说明 |
|------|------|
| 基础地址 | `https://example.com/api/mc`（示例域名，实际接入地址由服务方提供） |
| 协议 | HTTPS |
| 数据格式 | JSON（`Content-Type: application/json`） |
| 字符编码 | UTF-8 |
| 鉴权方式 | 游戏侧模组使用 `X-MC-Token` 请求头携带 API Key；论坛侧使用 `Authorization: Bearer <TOKEN>`；公开接口无需鉴权 |
| 时间格式 | ISO 8601（UTC），如 `2026-12-12T12:00:00.000Z` |

## 3. 通用约定

### 3.1 通用请求头

| Header | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是（有请求体时） | 固定 `application/json` |
| `X-MC-Token` | 按接口 | 绑定成功后返回的 API Key，取值形如 `mc_<API_KEY>` |
| `Authorization` | 按接口 | `Bearer <TOKEN>`，论坛侧登录态凭证 |

### 3.2 凭证说明

| 凭证 | 获取方式 | 有效期 | 使用方式 |
|------|----------|--------|----------|
| 绑定码 `mb_...` | 论坛端调用 `POST /api/mc/generate-token` | 一次性 | 作为 `bind_code` 传入绑定接口 |
| API Key `mc_...` | `POST /api/mc/bind` 成功返回 | 长期，直到解绑 | 放入 `X-MC-Token` 请求头 |
| 登录 Token | 论坛用户登录后由账号体系签发 | 按账号体系策略 | 放入 `Authorization: Bearer <TOKEN>` |

绑定成功后**必须持久化保存返回的 API Key**（建议写入模组配置文件），避免重复绑定；不同凭证不可混用，模组端不应调用仅限论坛端的接口。

### 3.3 响应结构

成功响应统一包含 `success` 字段，并按接口返回业务数据：

```json
{
  "success": true,
  "<业务字段>": {}
}
```

### 3.4 错误响应规范

所有接口出错时返回统一格式：

```json
{
  "error": "<错误描述>"
}
```

| HTTP 状态码 | 说明 |
|-------------|------|
| 400 | 请求参数错误 |
| 401 | 未认证（缺少 `X-MC-Token` 或登录 Token） |
| 404 | 资源不存在（如绑定码无效） |
| 409 | 冲突（如 MC 账号已被绑定） |
| 500 | 服务器内部错误 |

### 3.5 重试与幂等

- **失败重试**：网络请求失败时建议指数退避重试，最多 3 次；`400` / `404` / `409` 属业务错误，不应重试。
- **异步调用**：所有接口调用应在异步线程执行，不要阻塞游戏主线程。
- **进度去重**：上报进度时优先使用 `increment` 而非 `current_count`，避免并发覆盖。
- **任务注册时机**：建议在模组初始化时一次性注册所有任务，利用 `mod_id + task_key` 幂等特性安全重注册。

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/mc/bind` | 绑定游戏账号到论坛 | 绑定码 |
| POST | `/api/mc/progress` | 上报任务进度 | `X-MC-Token` |
| POST | `/api/mc/tasks/register` | 注册 / 更新自定义任务 | `X-MC-Token` |
| GET | `/api/mc/tasks` | 获取任务列表 | 无 |
| GET | `/api/mc/player` | 获取玩家绑定状态与任务进度 | `X-MC-Token` 或 `Bearer <TOKEN>` |
| POST | `/api/mc/claim` | 领取已完成任务奖励（论坛端） | `Bearer <TOKEN>` |
| POST | `/api/mc/generate-token` | 生成绑定码（论坛端） | `Bearer <TOKEN>` |

## 5. 接口详情

### 5.1 绑定账号

**POST** `/api/mc/bind`

**功能说明**：玩家在论坛生成绑定码后，在游戏内输入并调用此接口完成账号绑定，成功后返回持久化 API Key。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `bind_code` | string | 是 | 论坛生成的绑定码，形如 `mb_<BIND_CODE>` |
| `mc_uuid` | string | 是 | 玩家 UUID（带连字符） |
| `mc_username` | string | 是 | 玩家游戏名 |

#### 请求示例

```http
POST /api/mc/bind HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "bind_code": "mb_<BIND_CODE>",
  "mc_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "mc_username": "玩家游戏名"
}
```

#### 成功响应

```json
{
  "success": true,
  "api_key": "mc_<API_KEY>",
  "message": "绑定成功"
}
```

#### 失败响应

```json
{
  "error": "绑定码无效或已使用"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `success` | boolean | 是否绑定成功 |
| `api_key` | string | 后续调用凭证，需持久化保存 |
| `message` | string | 结果描述 |

#### Java 绑定示例

```java
public class McApiBinding {
    private static final String API_BASE = "https://example.com/api/mc";

    /**
     * 绑定 Minecraft 账号到论坛
     * @param bindCode  玩家在论坛生成的绑定码
     * @param uuid      玩家 UUID (带连字符)
     * @param username  玩家游戏名
     * @return API Key，绑定失败返回 null
     */
    public static String bindAccount(String bindCode, String uuid, String username) {
        try {
            URL url = new URL(API_BASE + "/bind");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);

            String body = String.format(
                "{\"bind_code\":\"%s\",\"mc_uuid\":\"%s\",\"mc_username\":\"%s\"}",
                bindCode, uuid, username
            );

            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.getBytes("UTF-8"));
            }

            int code = conn.getResponseCode();
            if (code == 200) {
                String response = new String(conn.getInputStream().readAllBytes(), "UTF-8");
                JsonObject json = JsonParser.parseString(response).getAsJsonObject();
                if (json.get("success").getAsBoolean()) {
                    return json.get("api_key").getAsString();
                }
            }
            return null;
        } catch (Exception e) {
            e.printStackTrace();
            return null;
        }
    }
}
```

#### 建议的游戏内指令

```text
/ember bind <绑定码>   — 绑定论坛账号
/ember status          — 查看绑定状态和任务进度
```

以上指令名仅为示例，模组可按自身命名空间调整。

### 5.2 上报任务进度

**POST** `/api/mc/progress`

**功能说明**：模组检测到玩家完成某些行为时调用，按增量或直接设定值更新任务进度；任务达成时返回提示信息。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `task_id` | number | 是 | 任务 ID |
| `increment` | number | 否 | 增量值（与 `current_count` 二选一） |
| `current_count` | number | 否 | 直接设置当前值（优先于 `increment`） |
| `completion_data` | string / object | 否 | 完成附加数据（如截图 URL 等） |

#### 请求示例

增量上报：

```http
POST /api/mc/progress HTTP/1.1
Host: example.com
X-MC-Token: mc_<API_KEY>
Content-Type: application/json

{
  "task_id": 1,
  "increment": 3
}
```

直接设置当前值：

```json
{
  "task_id": 1,
  "current_count": 7
}
```

#### 成功响应（未完成）

```json
{
  "success": true,
  "progress": {
    "current_count": 7,
    "target_count": 10,
    "is_completed": false,
    "percentage": 70
  }
}
```

#### 成功响应（任务完成）

```json
{
  "success": true,
  "progress": {
    "current_count": 10,
    "target_count": 10,
    "is_completed": true,
    "percentage": 100
  },
  "message": "任务完成！请前往论坛领取奖励"
}
```

#### 失败响应

```json
{
  "error": "缺少必要参数"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `progress.current_count` | number | 当前进度值 |
| `progress.target_count` | number | 目标值 |
| `progress.is_completed` | boolean | 任务是否已完成 |
| `progress.percentage` | number | 完成百分比（0-100） |
| `message` | string | 任务完成时的提示信息 |

#### Java 上报进度示例

```java
public class McApiProgress {
    private static final String API_BASE = "https://example.com/api/mc";
    private String apiKey; // 绑定时保存的 API Key

    public McApiProgress(String apiKey) {
        this.apiKey = apiKey;
    }

    /**
     * 增量上报进度
     */
    public boolean incrementProgress(int taskId, int amount) {
        return reportProgress(taskId, null, amount, null);
    }

    /**
     * 设置当前进度值
     */
    public boolean setCurrentProgress(int taskId, int currentCount) {
        return reportProgress(taskId, currentCount, null, null);
    }

    private boolean reportProgress(int taskId, Integer currentCount, Integer increment, String completionData) {
        try {
            URL url = new URL(API_BASE + "/progress");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("X-MC-Token", apiKey);
            conn.setDoOutput(true);

            JsonObject body = new JsonObject();
            body.addProperty("task_id", taskId);
            if (currentCount != null) body.addProperty("current_count", currentCount);
            if (increment != null) body.addProperty("increment", increment);
            if (completionData != null) body.addProperty("completion_data", completionData);

            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.toString().getBytes("UTF-8"));
            }

            if (conn.getResponseCode() == 200) {
                String response = new String(conn.getInputStream().readAllBytes(), "UTF-8");
                JsonObject json = JsonParser.parseString(response).getAsJsonObject();
                return json.get("success").getAsBoolean();
            }
            return false;
        } catch (Exception e) {
            e.printStackTrace();
            return false;
        }
    }
}
```

### 5.3 注册自定义任务

**POST** `/api/mc/tasks/register`

**功能说明**：模组动态注册任务，按 `mod_id + task_key` 幂等——相同组合已存在时执行更新。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `mod_id` | string | 是 | 模组标识（最长 100 字符） |
| `task_key` | string | 是 | 模组内任务唯一键（最长 100 字符） |
| `title` | string | 是 | 任务标题（最长 100 字符） |
| `description` | string | 否 | 任务描述（最长 500 字符） |
| `task_type` | string | 否 | 任务类型：`kill` / `craft` / `mine` / `explore` / `survive` / `achievement` / `custom` |
| `target_type` | string | 否 | 目标类型（如具体怪物名、物品名等） |
| `target_count` | number | 否 | 目标数量，默认 1 |
| `reward_fire_coins` | number | 否 | 奖励烬火币，默认 0 |
| `reward_points` | number | 否 | 奖励贡献点，默认 0 |
| `reward_badge` | string | 否 | 奖励徽章名称 |
| `icon` | string | 否 | 图标标识，默认 `custom` |
| `is_repeatable` | number | 否 | 是否可重复，`0` / `1`，默认 0 |
| `max_completions` | number | 否 | 最大完成次数，默认 1 |
| `metadata` | string / object | 否 | 附加元数据 |

#### 请求示例

```http
POST /api/mc/tasks/register HTTP/1.1
Host: example.com
X-MC-Token: mc_<API_KEY>
Content-Type: application/json

{
  "mod_id": "my_mod",
  "task_key": "kill_dragon",
  "title": "屠龙勇士",
  "description": "击杀末影龙",
  "task_type": "kill",
  "target_count": 1,
  "reward_fire_coins": 500,
  "reward_points": 200,
  "reward_badge": "屠龙者",
  "icon": "dragon"
}
```

#### 成功响应

```json
{
  "success": true,
  "action": "created",
  "task_key": "kill_dragon",
  "message": "任务注册成功"
}
```

#### 失败响应

```json
{
  "error": "缺少必要参数"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `action` | string | `created`（新建）或 `updated`（更新已有任务） |
| `task_key` | string | 本次注册的任务键 |
| `message` | string | 结果描述 |

### 5.4 获取任务列表

**GET** `/api/mc/tasks`

**功能说明**：获取已注册任务列表，公开接口，无需认证。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `mod_id` | string | 否 | 按模组筛选 |
| `task_type` | string | 否 | 按类型筛选 |

#### 请求示例

```http
GET /api/mc/tasks?mod_id=my_mod&task_type=kill HTTP/1.1
Host: example.com
```

#### 成功响应

```json
{
  "success": true,
  "tasks": [
    {
      "id": 1,
      "mod_id": "my_mod",
      "task_key": "kill_dragon",
      "title": "屠龙勇士",
      "description": "击杀末影龙",
      "task_type": "kill",
      "target_count": 1,
      "reward_fire_coins": 500,
      "reward_points": 200,
      "reward_badge": "屠龙者",
      "icon": "dragon",
      "is_repeatable": 0,
      "max_completions": 1,
      "created_at": "2026-12-12T12:00:00.000Z"
    }
  ],
  "count": 1
}
```

#### 失败响应

```json
{
  "error": "<错误描述>"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `tasks` | array | 任务列表 |
| `tasks[].id` | number | 任务 ID |
| `tasks[].mod_id` | string | 模组标识 |
| `tasks[].task_key` | string | 模组内任务唯一键 |
| `tasks[].title` | string | 任务标题 |
| `tasks[].description` | string | 任务描述 |
| `tasks[].task_type` | string | 任务类型 |
| `tasks[].target_count` | number | 目标数量 |
| `tasks[].reward_fire_coins` | number | 奖励烬火币 |
| `tasks[].reward_points` | number | 奖励贡献点 |
| `tasks[].reward_badge` | string | 奖励徽章名称 |
| `tasks[].icon` | string | 图标标识 |
| `tasks[].is_repeatable` | number | 是否可重复 |
| `tasks[].max_completions` | number | 最大完成次数 |
| `tasks[].created_at` | string | 创建时间 |
| `count` | number | 返回条数 |

### 5.5 获取玩家进度

**GET** `/api/mc/player`

**功能说明**：查询当前玩家的绑定状态与全部任务进度。游戏侧使用 `X-MC-Token`，论坛侧使用 JWT。

#### 请求参数

无。

#### 请求示例

游戏侧：

```http
GET /api/mc/player HTTP/1.1
Host: example.com
X-MC-Token: mc_<API_KEY>
```

论坛侧：

```http
GET /api/mc/player HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

#### 成功响应

```json
{
  "success": true,
  "binding": {
    "bound": true,
    "mc_username": "Steve",
    "mc_uuid": "550e8400-e29b-41d4-a716-446655440000",
    "mc_token": "mc_<API_KEY>"
  },
  "stats": {
    "total": 3,
    "completed": 1,
    "claimable": 1,
    "in_progress": 1
  },
  "tasks": [
    {
      "task_id": 1,
      "mod_id": "my_mod",
      "task_key": "kill_dragon",
      "title": "屠龙勇士",
      "description": "击杀末影龙",
      "task_type": "kill",
      "target_count": 1,
      "icon": "dragon",
      "reward": { "fire_coins": 500, "points": 200, "badge": "屠龙者" },
      "is_repeatable": 0,
      "progress": {
        "current_count": 1,
        "is_completed": true,
        "is_claimed": false,
        "completed_at": "2026-12-12T12:30:00.000Z",
        "claimed_at": null,
        "percentage": 100
      }
    }
  ]
}
```

#### 失败响应

```json
{
  "error": "未认证（缺少 X-MC-Token 或 JWT）"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `binding.bound` | boolean | 是否已绑定 |
| `binding.mc_username` | string | 绑定的游戏名 |
| `binding.mc_uuid` | string | 绑定的游戏 UUID |
| `binding.mc_token` | string | 该绑定对应的 API Key |
| `stats.total` | number | 任务总数 |
| `stats.completed` | number | 已完成任务数 |
| `stats.claimable` | number | 可领取奖励的任务数 |
| `stats.in_progress` | number | 进行中任务数 |
| `tasks[].task_id` | number | 任务 ID |
| `tasks[].reward` | object | 奖励内容：`fire_coins` / `points` / `badge` |
| `tasks[].progress.current_count` | number | 当前进度值 |
| `tasks[].progress.is_completed` | boolean | 是否已完成 |
| `tasks[].progress.is_claimed` | boolean | 奖励是否已领取 |
| `tasks[].progress.completed_at` | string / null | 完成时间 |
| `tasks[].progress.claimed_at` | string / null | 领取时间 |
| `tasks[].progress.percentage` | number | 完成百分比 |

### 5.6 领取奖励（论坛端）

**POST** `/api/mc/claim`

**功能说明**：玩家在论坛端领取已完成任务的奖励。需要登录态（JWT），模组端不可调用。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `task_id` | number | 是 | 要领取奖励的任务 ID |

#### 请求示例

```http
POST /api/mc/claim HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
Content-Type: application/json

{ "task_id": 1 }
```

#### 成功响应

```json
{
  "success": true,
  "reward": {
    "fire_coins": 500,
    "points": 200,
    "badge": "屠龙者"
  },
  "message": "成功领取「屠龙勇士」奖励"
}
```

#### 失败响应

```json
{
  "error": "任务未完成或奖励已领取"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `reward.fire_coins` | number | 发放的烬火币 |
| `reward.points` | number | 发放的贡献点 |
| `reward.badge` | string | 发放的徽章名称 |
| `message` | string | 结果描述 |

### 5.7 生成绑定码（论坛端）

**POST** `/api/mc/generate-token`

**功能说明**：论坛用户生成一次性绑定码，用于在游戏内完成账号绑定。需要登录态（JWT）。

#### 请求参数

无。

#### 请求示例

```http
POST /api/mc/generate-token HTTP/1.1
Host: example.com
Authorization: Bearer <TOKEN>
```

#### 成功响应（未绑定）

```json
{
  "success": true,
  "already_bound": false,
  "bind_code": "mb_<BIND_CODE>",
  "message": "请在游戏内输入绑定指令"
}
```

#### 成功响应（已绑定）

```json
{
  "success": true,
  "already_bound": true,
  "binding": {
    "mc_username": "Steve",
    "mc_uuid": "550e8400-e29b-41d4-a716-446655440000"
  },
  "message": "已绑定MC账号"
}
```

#### 失败响应

```json
{
  "error": "未认证（缺少 X-MC-Token 或 JWT）"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `already_bound` | boolean | 该论坛账号是否已绑定游戏账号 |
| `bind_code` | string | 生成的绑定码，仅未绑定时返回 |
| `binding.mc_username` | string | 已绑定的游戏名 |
| `binding.mc_uuid` | string | 已绑定的游戏 UUID |
| `message` | string | 结果描述 |

### 5.8 完整接入流程

```text
1. 玩家在论坛「MC 联动任务」页面点击「生成绑定码」
   → 调用 POST /api/mc/generate-token（JWT 认证）
   → 获得绑定码：mb_<BIND_CODE>

2. 玩家在游戏内输入：/ember bind mb_<BIND_CODE>
   → 模组调用 POST /api/mc/bind，传入 bind_code + mc_uuid + mc_username
   → 获得并保存 API Key：mc_<API_KEY>

3. 模组启动时调用 POST /api/mc/tasks/register 注册自定义任务
   → 使用 X-MC-Token 认证

4. 游戏运行中，模组检测到玩家行为时调用 POST /api/mc/progress 上报进度
   → 使用 X-MC-Token 认证

5. 玩家回到论坛，在「MC 联动任务」页面领取奖励
   → 调用 POST /api/mc/claim（JWT 认证）
```

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| — | 400 | 缺少必要参数或参数不合法 | 校验请求体字段后重试，不要原样重发 |
| — | 401 | 未认证（缺少 `X-MC-Token` 或登录 Token） | 检查凭证是否已保存、是否失效；失效则重新绑定或重新登录 |
| — | 404 | 资源不存在（如绑定码无效或已使用） | 提示玩家重新生成绑定码，不要重试 |
| — | 409 | 冲突（如 MC 账号已被其他用户绑定） | 提示玩家先解绑或联系管理员 |
| — | 500 | 服务器内部错误 | 指数退避重试（建议最多 3 次） |

> 绑定接口在参数缺失、绑定码无效、账号冲突三类场景下分别返回 `400` / `404` / `409`；其余接口的通用错误返回格式一致，均为 `{"error": "<错误描述>"}`。

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-12-12 | 首次整理发布：统一文档结构与鉴权说明，覆盖绑定、进度上报、任务注册、任务列表、玩家进度、奖励领取、绑定码生成共 7 个接口；示例域名与密钥统一改为占位符 |
