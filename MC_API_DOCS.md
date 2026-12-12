# Minecraft 模组联动 API 文档

本文档供 Minecraft 模组开发者参考，实现模组与方块社区论坛的联动。

---

## 概览

| 项目 | 说明 |
|------|------|
| 基础地址 | `https://你的域名/api/mc` |
| 认证方式 | `X-MC-Token` 请求头携带 API Key |
| 数据格式 | JSON |
| 编码 | UTF-8 |

## 核心概念

| 概念 | 说明 |
|------|------|
| **绑定码** (`mb_` 前缀) | 一次性凭证，用户在论坛生成后在游戏内输入完成绑定 |
| **API Key** (`mc_` 前缀) | 持久化密钥，绑定成功后返回，模组保存后用于后续所有 API 调用 |
| **任务** | 模组自定义的成就/目标，玩家完成后可回论坛领取奖励 |
| **进度** | 模组上报的玩家任务完成情况 |

---

## 1. 绑定账号

玩家需要在论坛生成绑定码，然后在游戏内调用此接口完成绑定。

```
POST /api/mc/bind
Content-Type: application/json

{
  "bind_code": "mb_xxxxxxxxxxxxxxxx",
  "mc_uuid": "玩家UUID",
  "mc_username": "玩家游戏名"
}
```

**成功响应 (200)**:
```json
{
  "success": true,
  "api_key": "mc_xxxxxxxxxxxxxxxx",
  "message": "绑定成功"
}
```

**失败响应**:
| 状态码 | 场景 |
|--------|------|
| 400 | 缺少必要参数 |
| 404 | 绑定码无效或已使用 |
| 409 | 该 MC 账号已被其他用户绑定 |

**重要**：绑定成功后必须保存返回的 `api_key`，后续所有 API 调用都需要它。

### Java 绑定示例

```java
public class EmberApiBinding {
    private static final String API_BASE = "https://你的域名/api/mc";
    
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

### 建议的游戏内指令

```
/ember bind <绑定码>   — 绑定论坛账号
/ember status          — 查看绑定状态和任务进度
```

---

## 2. 上报任务进度

模组在检测到玩家完成某些行为时，调用此接口上报进度。

```
POST /api/mc/progress
X-MC-Token: mc_xxxxxxxxxxxxxxxx
Content-Type: application/json

{
  "task_id": 1,
  "increment": 3
}
```

或直接设置当前值：

```json
{
  "task_id": 1,
  "current_count": 7
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| task_id | number | 是 | 任务 ID |
| increment | number | 否 | 增量值（与 current_count 二选一） |
| current_count | number | 否 | 直接设置当前值（优先于 increment） |
| completion_data | string/object | 否 | 完成附加数据（如截图URL等） |

**成功响应 (200)**:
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

任务完成时额外返回 `message` 字段：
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

### Java 上报进度示例

```java
public class EmberApiProgress {
    private static final String API_BASE = "https://你的域名/api/mc";
    private String apiKey; // 绑定时保存的 API Key
    
    public EmberApiProgress(String apiKey) {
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

---

## 3. 注册自定义任务

模组可以动态注册任务，支持 `mod_id + task_key` 幂等（相同则更新）。

```
POST /api/mc/tasks/register
X-MC-Token: mc_xxxxxxxxxxxxxxxx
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

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| mod_id | string | 是 | 模组标识（最长100字符） |
| task_key | string | 是 | 模组内任务唯一键（最长100字符） |
| title | string | 是 | 任务标题（最长100字符） |
| description | string | 否 | 任务描述（最长500字符） |
| task_type | string | 否 | 任务类型：kill/craft/mine/explore/survive/achievement/custom |
| target_type | string | 否 | 目标类型（如具体怪物名、物品名等） |
| target_count | number | 否 | 目标数量，默认1 |
| reward_fire_coins | number | 否 | 奖励烬火币，默认0 |
| reward_points | number | 否 | 奖励贡献点，默认0 |
| reward_badge | string | 否 | 奖励徽章名称 |
| icon | string | 否 | 图标标识，默认 custom |
| is_repeatable | number | 否 | 是否可重复，0/1，默认0 |
| max_completions | number | 否 | 最大完成次数，默认1 |
| metadata | string/object | 否 | 附加元数据 |

**成功响应 (200)**:
```json
{
  "success": true,
  "action": "created",
  "task_key": "kill_dragon",
  "message": "任务注册成功"
}
```

`action` 字段：`created`（新建）或 `updated`（更新已有任务）

---

## 4. 获取任务列表

公开接口，无需认证。

```
GET /api/mc/tasks?mod_id=my_mod&task_type=kill
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| mod_id | string | 否 | 按模组筛选 |
| task_type | string | 否 | 按类型筛选 |

**成功响应 (200)**:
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
      "created_at": "2026-05-30T12:00:00.000Z"
    }
  ],
  "count": 1
}
```

---

## 5. 获取玩家进度

查询当前玩家的绑定状态和所有任务进度。

```
GET /api/mc/player
X-MC-Token: mc_xxxxxxxxxxxxxxxx
```

或使用 JWT 认证（论坛端调用）：
```
GET /api/mc/player
Authorization: Bearer <jwt_token>
```

**成功响应 (200)**:
```json
{
  "success": true,
  "binding": {
    "bound": true,
    "mc_username": "Steve",
    "mc_uuid": "550e8400-e29b-41d4-a716-446655440000",
    "mc_token": "mc_xxxxxxxxxxxxxxxx"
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
        "completed_at": "2026-05-30T12:30:00.000Z",
        "claimed_at": null,
        "percentage": 100
      }
    }
  ]
}
```

---

## 6. 领取奖励（论坛端）

玩家在论坛端领取已完成任务的奖励。此接口需要 JWT 认证，模组端不可调用。

```
POST /api/mc/claim
Authorization: Bearer <jwt_token>
Content-Type: application/json

{ "task_id": 1 }
```

**成功响应 (200)**:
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

---

## 7. 生成绑定码（论坛端）

论坛用户生成绑定码，用于在游戏内完成账号绑定。

```
POST /api/mc/generate-token
Authorization: Bearer <jwt_token>
```

**成功响应 (200)**:
```json
{
  "success": true,
  "already_bound": false,
  "bind_code": "mb_xxxxxxxxxxxxxxxx",
  "message": "请在游戏内输入绑定指令"
}
```

如果已绑定，返回：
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

---

## 完整接入流程

```
1. 玩家在论坛"MC联动任务"页面点击"生成绑定码"
   → 获得绑定码: mb_xxxxxxxxxxxxxxxx

2. 玩家在游戏内输入: /ember bind mb_xxxxxxxxxxxxxxxx
   → 模组调用 POST /api/mc/bind，传入 bind_code + mc_uuid + mc_username
   → 获得并保存 API Key: mc_xxxxxxxxxxxxxxxx

3. 模组启动时调用 POST /api/mc/tasks/register 注册自定义任务
   → 使用 X-MC-Token 认证

4. 游戏运行中，模组检测到玩家行为时调用 POST /api/mc/progress 上报进度
   → 使用 X-MC-Token 认证

5. 玩家回到论坛，在"MC联动任务"页面领取奖励
   → 使用 JWT 认证
```

---

## 错误响应格式

所有接口在出错时返回统一格式：

```json
{
  "error": "错误描述"
}
```

| HTTP 状态码 | 说明 |
|-------------|------|
| 400 | 请求参数错误 |
| 401 | 未认证（缺少 X-MC-Token 或 JWT） |
| 404 | 资源不存在（如绑定码无效） |
| 409 | 冲突（如 MC 账号已被绑定） |
| 500 | 服务器内部错误 |

---

## 模组开发建议

1. **持久化 API Key**：绑定成功后，将 API Key 保存到模组配置文件中，避免重复绑定
2. **失败重试**：网络请求失败时建议指数退避重试（最多3次）
3. **异步调用**：所有 API 调用应在异步线程执行，不要阻塞主线程
4. **进度去重**：上报进度时使用 increment 而非 current_count，避免并发覆盖
5. **任务注册时机**：建议在模组初始化时注册所有任务，利用幂等特性安全重注册
