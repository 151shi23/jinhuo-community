# 移动端开发者 API 文档

> 一句话定位：面向 Android / iOS / Flutter 移动端开发者，用一组 HTTP 接口完成客户端标识、在线状态维护、首页广告轮播与公告通知的接入。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v1.0 |
| 适用范围 | 移动端客户端（Android / iOS / Flutter）。覆盖设备注册与查询、在线人数与心跳、广告轮播、公告通知共 6 个对外接口；不包含后台管理与内容运营接口 |
| 更新日期 | 2026-12-12 |

## 1. 概述

本文档描述移动端客户端在启动与运行过程中需要调用的四个能力模块：

1. **客户端注册与标识**：应用启动时上报设备信息，服务端返回客户端标识 token，并在同一次调用中下发初始化数据（在线人数、广告轮播、公告），减少启动阶段的请求次数。
2. **在线人数**：查询当前在线人数（可选返回在线用户列表），并通过定时心跳维持在线状态。
3. **广告 / 轮播图**：获取启用的轮播图资源，用于首页轮播、开屏广告等场景。
4. **公告通知**：获取启用的公告，用于首页弹窗与公告列表。

所有接口均为 HTTPS + JSON，字符编码 UTF-8；除登录态校验外，本文档涉及的接口均不需要用户登录即可调用。

## 2. 基础信息

| 项目 | 说明 |
|------|------|
| 基础地址 | `https://example.com`（示例域名，实际接入地址由服务方提供） |
| 协议 | HTTPS |
| 数据格式 | JSON（`Content-Type: application/json`） |
| 字符编码 | UTF-8 |
| 鉴权方式 | 公开接口无需鉴权；需要登录态的调用使用 `Authorization: Bearer <TOKEN>` |
| 时间格式 | ISO 8601（UTC），如 `2026-12-12T10:30:00.000Z` |

## 3. 通用约定

### 3.1 通用请求头

| Header | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是 | 固定 `application/json` |
| `Authorization` | 否 | `Bearer <TOKEN>`，仅在需要用户登录态的请求中携带 |
| `X-Client-Token` | 否 | 设备注册接口返回的 `<CLIENT_TOKEN>`，用于标识客户端设备 |
| `X-Client-Platform` | 建议 | `android` / `ios` / `flutter` |
| `X-Client-Version` | 建议 | 应用版本号，如 `1.0.0` |
| `X-Device-ID` | 建议 | 设备唯一标识，与请求体中的 `device_id` 保持一致 |

### 3.2 客户端标识与 Token

| 标识 | 获取方式 | 用途 |
|------|----------|------|
| `device_id` | 由客户端生成并持久化 | 设备唯一标识，注册与查询设备状态的主键 |
| `<CLIENT_TOKEN>` | 调用 `POST /api/client/register` 返回 | 客户端（设备）标识，可放入 `X-Client-Token` 请求头 |
| `<TOKEN>` | 用户登录后由账号体系签发 | 用户登录态，放入 `Authorization: Bearer <TOKEN>` 请求头 |

- `client_token` 与用户登录 token 是两类不同凭证，不可混用。
- **设备标识建议**：Android 推荐使用 `Settings.Secure.ANDROID_ID`；不要使用 IMEI（需要权限且 Android 10+ 已限制）。用户清除应用数据后 `device_id` 会重新生成，属正常现象。

### 3.3 响应结构

成功响应统一为：

```json
{
  "success": true,
  "data": {}
}
```

部分接口在顶层直接返回业务字段（如 `onlineCount`、`banners`、`announcements`），具体以各接口示例为准。判断请求是否成功请以 `success` 字段（或 HTTP 状态码）为准。

### 3.4 错误响应规范

失败响应统一为：

```json
{
  "success": false,
  "error": "<错误描述>"
}
```

| HTTP 状态码 | 含义 |
|-------------|------|
| 200 | 成功 |
| 400 | 参数错误 |
| 401 | 未认证（需登录或凭证失效） |
| 403 | 无权限 |
| 404 | 资源不存在 |
| 500 | 服务器错误 |

### 3.5 资源地址约定

- `banners[].imageUrl` 为完整 URL，可直接交由图片库（Glide / Coil / SDWebImage）加载，示例：`https://example.com/banner1.jpg`。
- `banners[].link` 可能是站内路径（如 `/events/spring`），也可能是完整外部 URL，客户端需分别处理。

### 3.6 调用频率建议

| 场景 | 建议频率 | 说明 |
|------|----------|------|
| 设备注册 | 每次应用启动一次 | 一次调用即可拿到初始化数据，无需额外请求 |
| 心跳上报 | 每 60 秒一次 | 5 分钟无心跳服务端自动置为离线 |
| 在线人数 / 广告 / 公告 | 按页面需要拉取 | 建议配合本地缓存，避免高频轮询 |

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/client/register` | 设备注册 / 更新设备信息，返回客户端标识与初始化数据 | 否 |
| GET | `/api/client/register` | 查询设备是否已注册 | 否 |
| GET | `/api/online-users` | 获取在线人数（可选返回在线用户列表） | 否 |
| POST | `/api/online-users` | 心跳更新，保持在线状态 | 否 |
| GET | `/api/banners` | 获取广告 / 轮播图列表 | 否 |
| GET | `/api/announcements` | 获取公告列表 | 否 |

## 5. 接口详情

### 5.1 设备注册

**POST** `/api/client/register`

**功能说明**：应用每次启动时调用，注册或更新设备信息。接口返回客户端标识 token 及初始化数据（在线人数、广告、公告），一次调用完成启动初始化。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `device_id` | string | 是 | 设备唯一标识（Android 推荐用 `Settings.Secure.ANDROID_ID`） |
| `platform` | string | 否 | 平台标识：`android`（默认）、`ios`、`flutter` |
| `app_version` | string | 否 | 应用版本号 |
| `os_version` | string | 否 | 系统版本号 |
| `device_model` | string | 否 | 设备型号 |
| `device_brand` | string | 否 | 设备品牌 |
| `screen_width` | int | 否 | 屏幕宽度（px） |
| `screen_height` | int | 否 | 屏幕高度（px） |
| `user_id` | int | 否 | 已登录用户 ID，未登录不传 |

#### 请求示例

```http
POST /api/client/register HTTP/1.1
Host: example.com
Content-Type: application/json
X-Client-Platform: android
X-Client-Version: 1.0.0

{
  "device_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "platform": "android",
  "app_version": "1.0.0",
  "os_version": "13",
  "device_model": "Pixel 7",
  "device_brand": "Google",
  "screen_width": 1080,
  "screen_height": 2400,
  "user_id": 123
}
```

#### 成功响应

```json
{
  "success": true,
  "data": {
    "client_token": "<CLIENT_TOKEN>",
    "device_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "platform": "android",
    "registered_at": "2026-12-12T10:30:00.000Z"
  },
  "init_data": {
    "online_count": 42,
    "banners": [
      {
        "id": 1,
        "title": "春季活动",
        "description": "参与活动赢取积分",
        "imageUrl": "https://example.com/banner1.jpg",
        "link": "/events/spring",
        "displayOrder": 1
      }
    ],
    "announcements": [
      {
        "id": 1,
        "title": "系统维护通知",
        "content": "今晚 22:00-23:00 进行系统维护",
        "type": "warning",
        "priority": 10,
        "createdAt": "2026-12-12T08:00:00.000Z"
      }
    ],
    "server_time": "2026-12-12T10:30:00.000Z"
  }
}
```

#### 失败响应

```json
{
  "success": false,
  "error": "device_id 不能为空"
}
```

#### 响应字段说明

| 字段 | 说明 |
|------|------|
| `data.client_token` | 客户端标识 token，可放入 `X-Client-Token` 请求头 |
| `data.device_id` | 设备 ID（原样返回） |
| `data.platform` | 平台标识 |
| `data.registered_at` | 本次注册 / 更新时间 |
| `init_data.online_count` | 当前在线人数 |
| `init_data.banners` | 广告 / 轮播图列表 |
| `init_data.announcements` | 公告列表 |
| `init_data.server_time` | 服务器时间（ISO 8601） |

#### Android 调用示例（OkHttp）

```kotlin
val deviceId = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID)

val json = JSONObject().apply {
    put("device_id", deviceId)
    put("platform", "android")
    put("app_version", BuildConfig.VERSION_NAME)
    put("os_version", Build.VERSION.RELEASE)
    put("device_model", Build.MODEL)
    put("device_brand", Build.BRAND)
    put("screen_width", resources.displayMetrics.widthPixels)
    put("screen_height", resources.displayMetrics.heightPixels)
    // 如果已登录
    if (userId != null) put("user_id", userId)
}

val request = Request.Builder()
    .url("$BASE_URL/api/client/register")
    .post(json.toRequestBody("application/json".toMediaType()))
    .addHeader("X-Client-Platform", "android")
    .addHeader("X-Client-Version", BuildConfig.VERSION_NAME)
    .build()

val response = client.newCall(request).execute()
val result = JSONObject(response.body?.string() ?: "")

// 保存 client_token
val clientToken = result.getJSONObject("data").getString("client_token")
preferences.edit().putString("client_token", clientToken).apply()

// 使用 init_data
val onlineCount = result.getJSONObject("init_data").getInt("online_count")
val banners = result.getJSONObject("init_data").getJSONArray("banners")
```

### 5.2 查询设备状态

**GET** `/api/client/register?device_id=<DEVICE_ID>`

**功能说明**：查询指定设备是否已完成注册，可用于判断是否需要重新注册或刷新客户端标识。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `device_id` | string | 是 | 设备唯一标识 |

#### 请求示例

```http
GET /api/client/register?device_id=a1b2c3d4-e5f6-7890-abcd-ef1234567890 HTTP/1.1
Host: example.com
```

#### 成功响应（已注册）

```json
{
  "success": true,
  "exists": true,
  "device": {
    "device_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "platform": "android",
    "client_token": "<CLIENT_TOKEN>",
    "app_version": "1.0.0",
    "device_model": "Pixel 7",
    "device_brand": "Google",
    "user_id": 123,
    "is_active": true,
    "last_active_at": "2026-12-12T10:30:00.000Z",
    "created_at": "2026-12-12T08:00:00.000Z"
  }
}
```

#### 成功响应（未注册）

```json
{
  "success": true,
  "exists": false,
  "message": "设备未注册，请调用 POST 注册"
}
```

#### 失败响应

```json
{
  "success": false,
  "error": "device_id 不能为空"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `exists` | boolean | 设备是否已注册 |
| `device.device_id` | string | 设备唯一标识 |
| `device.platform` | string | 平台标识 |
| `device.client_token` | string | 客户端标识 token |
| `device.app_version` | string | 最近一次上报的应用版本号 |
| `device.device_model` | string | 设备型号 |
| `device.device_brand` | string | 设备品牌 |
| `device.user_id` | int | 关联用户 ID |
| `device.is_active` | boolean | 设备是否处于启用状态 |
| `device.last_active_at` | string | 最后活跃时间 |
| `device.created_at` | string | 注册时间 |
| `message` | string | 未注册时的提示信息 |

### 5.3 获取在线人数

**GET** `/api/online-users`

**功能说明**：获取当前在线人数，可通过 `withUsers` 参数一并获取在线用户列表。无需认证。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `withUsers` | string | 否 | 设为 `true` 时返回在线用户列表 |

#### 请求示例

```http
GET /api/online-users HTTP/1.1
Host: example.com
```

```http
GET /api/online-users?withUsers=true HTTP/1.1
Host: example.com
```

#### 成功响应（仅人数）

```json
{
  "success": true,
  "onlineCount": 42,
  "onlineUsers": [],
  "lastUpdate": "2026-12-12T10:30:00.000Z"
}
```

#### 成功响应（含用户列表）

```json
{
  "success": true,
  "onlineCount": 42,
  "onlineUsers": [
    {
      "id": 1,
      "username": "张三",
      "email": "user@example.com",
      "experience": 1500,
      "isAdmin": false,
      "lastActive": "2026-12-12T10:29:00.000Z"
    }
  ],
  "lastUpdate": "2026-12-12T10:30:00.000Z"
}
```

#### 失败响应

```json
{
  "success": false,
  "error": "<错误描述>"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `onlineCount` | int | 当前在线人数（5 分钟内有活跃） |
| `onlineUsers` | array | 在线用户列表（仅 `withUsers=true` 时返回） |
| `onlineUsers[].id` | int | 用户 ID |
| `onlineUsers[].username` | string | 用户名 |
| `onlineUsers[].email` | string | 用户邮箱 |
| `onlineUsers[].experience` | int | 经验值 |
| `onlineUsers[].isAdmin` | boolean | 是否管理员 |
| `onlineUsers[].lastActive` | string | 最后活跃时间 |
| `lastUpdate` | string | 统计数据更新时间 |

### 5.4 心跳更新

**POST** `/api/online-users`

**功能说明**：已登录用户定期发送心跳以保持在线状态，建议每 60 秒一次；5 分钟无心跳自动离线。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `userId` | int | 是 | 用户 ID |

#### 请求示例

```http
POST /api/online-users HTTP/1.1
Host: example.com
Content-Type: application/json

{
  "userId": 123
}
```

#### 成功响应

```json
{
  "success": true,
  "message": "心跳更新成功"
}
```

#### 失败响应

```json
{
  "success": false,
  "error": "userId 不能为空"
}
```

#### Android 心跳实现示例

```kotlin
// 使用 Coroutine 定期发送心跳
val heartbeatJob = CoroutineScope(Dispatchers.IO).launch {
    while (isActive) {
        try {
            val json = JSONObject().put("userId", currentUserId)
            val request = Request.Builder()
                .url("$BASE_URL/api/online-users")
                .post(json.toRequestBody("application/json".toMediaType()))
                .build()
            client.newCall(request).execute().close()
        } catch (e: Exception) {
            Log.w("Heartbeat", "心跳发送失败", e)
        }
        delay(60_000) // 60 秒
    }
}

// 退出登录时取消
heartbeatJob.cancel()
```

### 5.5 获取广告 / 轮播图列表

**GET** `/api/banners`

**功能说明**：获取所有启用的广告 / 轮播图，适用于首页轮播、开屏广告等场景。无需认证。

#### 请求参数

无。

#### 请求示例

```http
GET /api/banners HTTP/1.1
Host: example.com
```

#### 成功响应

```json
{
  "success": true,
  "banners": [
    {
      "id": 1,
      "title": "春季活动",
      "description": "参与活动赢取积分",
      "imageUrl": "https://example.com/banner1.jpg",
      "link": "/events/spring",
      "isActive": true,
      "displayOrder": 1,
      "createdAt": "2026-12-10T08:00:00.000Z"
    },
    {
      "id": 2,
      "title": "新版本更新",
      "description": "V2.0 全新上线",
      "imageUrl": "https://example.com/banner2.jpg",
      "link": "https://example.com/update",
      "isActive": true,
      "displayOrder": 2,
      "createdAt": "2026-12-11T10:00:00.000Z"
    }
  ]
}
```

#### 失败响应

```json
{
  "success": false,
  "error": "<错误描述>"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | int | 广告 ID |
| `title` | string | 广告标题 |
| `description` | string | 广告描述 |
| `imageUrl` | string | 图片完整 URL |
| `link` | string | 点击跳转链接，可能是站内路径或外部 URL |
| `isActive` | boolean | 是否启用 |
| `displayOrder` | int | 显示顺序（数字越小越靠前） |
| `createdAt` | string | 创建时间 |

#### Android 轮播图实现示例

```kotlin
// 数据模型
data class Banner(
    val id: Int,
    val title: String,
    val description: String,
    val imageUrl: String,
    val link: String,
    val displayOrder: Int
)

// 加载轮播图
suspend fun loadBanners(): List<Banner> {
    val response = client.newCall(
        Request.Builder().url("$BASE_URL/api/banners").build()
    ).execute()

    val json = JSONObject(response.body?.string() ?: "")
    val bannersArray = json.getJSONArray("banners")

    return (0 until bannersArray.length()).map { i ->
        val obj = bannersArray.getJSONObject(i)
        Banner(
            id = obj.getInt("id"),
            title = obj.getString("title"),
            description = obj.optString("description"),
            imageUrl = obj.getString("imageUrl"),
            link = obj.optString("link"),
            displayOrder = obj.getInt("displayOrder")
        )
    }
}

// 在 ViewPager2 中使用
// 点击时判断 link 类型
fun onBannerClick(banner: Banner) {
    if (banner.link.startsWith("http")) {
        // 外部链接，打开浏览器或 WebView
        openWebView(banner.link)
    } else {
        // 站内路径，使用 Navigation 跳转
        navigateToPath(banner.link)
    }
}
```

### 5.6 获取公告列表

**GET** `/api/announcements`

**功能说明**：获取所有启用的公告，适用于首页公告弹窗、公告列表等场景。无需认证。

#### 请求参数

无。

#### 请求示例

```http
GET /api/announcements HTTP/1.1
Host: example.com
```

#### 成功响应

```json
{
  "success": true,
  "announcements": [
    {
      "id": 1,
      "title": "系统维护通知",
      "content": "今晚 22:00-23:00 进行系统维护，届时服务将暂时不可用。",
      "type": "warning",
      "priority": 10,
      "isActive": true,
      "createdAt": "2026-12-12T08:00:00.000Z"
    },
    {
      "id": 2,
      "title": "新功能上线",
      "content": "赛事系统已上线，快来体验吧！",
      "type": "info",
      "priority": 5,
      "isActive": true,
      "createdAt": "2026-12-11T10:00:00.000Z"
    }
  ]
}
```

#### 失败响应

```json
{
  "success": false,
  "error": "<错误描述>"
}
```

#### 响应字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | int | 公告 ID |
| `title` | string | 公告标题 |
| `content` | string | 公告内容（支持 Markdown） |
| `type` | string | 公告类型：`info` / `warning` / `success` / `error` |
| `priority` | int | 优先级（数字越大越靠前） |
| `isActive` | boolean | 是否启用 |
| `createdAt` | string | 创建时间 |

#### 公告类型与 UI 映射

| `type` | 含义 | 建议 UI |
|--------|------|---------|
| `info` | 普通信息 | 蓝色图标，普通弹窗 |
| `warning` | 警告 | 橙色图标，醒目弹窗 |
| `success` | 成功 | 绿色图标 |
| `error` | 错误 | 红色图标，紧急弹窗 |

#### Android 公告弹窗实现示例

```kotlin
// 数据模型
data class Announcement(
    val id: Int,
    val title: String,
    val content: String,
    val type: String,  // info, warning, success, error
    val priority: Int
)

// 获取公告并显示弹窗
suspend fun checkAnnouncements(context: Context) {
    val response = client.newCall(
        Request.Builder().url("$BASE_URL/api/announcements").build()
    ).execute()

    val json = JSONObject(response.body?.string() ?: "")
    val announcements = json.getJSONArray("announcements")

    if (announcements.length() > 0) {
        val first = announcements.getJSONObject(0)
        val type = first.getString("type")

        // 根据 type 设置弹窗样式
        val iconRes = when (type) {
            "warning" -> R.drawable.ic_warning
            "error" -> R.drawable.ic_error
            "success" -> R.drawable.ic_success
            else -> R.drawable.ic_info
        }

        // 显示弹窗
        withContext(Dispatchers.Main) {
            AlertDialog.Builder(context)
                .setIcon(iconRes)
                .setTitle(first.getString("title"))
                .setMessage(first.getString("content"))
                .setPositiveButton("知道了", null)
                .show()
        }
    }
}
```

### 5.7 推荐启动流程

```text
应用启动
  │
  ├─ 1. POST /api/client/register  ──→ 获取 client_token + init_data
  │     ├─ 保存 client_token 到本地（如 SharedPreferences）
  │     ├─ 显示在线人数
  │     ├─ 加载轮播图
  │     └─ 显示公告弹窗
  │
  ├─ 2. 检查本地是否有登录 token
  │     ├─ 有 → GET /api/auth/me 校验 token 有效性（由账号体系提供）
  │     │     ├─ 有效 → 进入主页（已登录状态）
  │     │     └─ 无效 → 清除 token，进入登录页
  │     └─ 无 → 进入登录页
  │
  └─ 3. 启动心跳定时器（已登录时）
        └─ 每 60 秒 POST /api/online-users
```

**完整启动代码示例**：

```kotlin
class AppInitializer(private val context: Context) {

    private val client = OkHttpClient()
    private val prefs = context.getSharedPreferences("app", Context.MODE_PRIVATE)
    private val baseUrl = "https://example.com"

    suspend fun initialize(): InitResult {
        // Step 1: 设备注册
        val registerResult = registerDevice()

        // Step 2: 验证登录状态
        val isLoggedIn = verifyLogin()

        // Step 3: 启动心跳（已登录时）
        if (isLoggedIn) {
            startHeartbeat()
        }

        return InitResult(
            clientToken = registerResult.clientToken,
            onlineCount = registerResult.onlineCount,
            banners = registerResult.banners,
            announcements = registerResult.announcements,
            isLoggedIn = isLoggedIn
        )
    }

    private suspend fun registerDevice(): RegisterResult {
        val deviceId = Settings.Secure.getString(
            context.contentResolver, Settings.Secure.ANDROID_ID
        )

        val json = JSONObject().apply {
            put("device_id", deviceId)
            put("platform", "android")
            put("app_version", BuildConfig.VERSION_NAME)
            put("os_version", Build.VERSION.RELEASE)
            put("device_model", Build.MODEL)
            put("device_brand", Build.BRAND)
        }

        val request = Request.Builder()
            .url("$baseUrl/api/client/register")
            .post(json.toRequestBody("application/json".toMediaType()))
            .build()

        val response = client.newCall(request).execute()
        val result = JSONObject(response.body?.string() ?: "")

        val clientToken = result.getJSONObject("data").getString("client_token")
        prefs.edit().putString("client_token", clientToken).apply()

        val initData = result.getJSONObject("init_data")
        return RegisterResult(
            clientToken = clientToken,
            onlineCount = initData.getInt("online_count"),
            banners = parseBanners(initData.getJSONArray("banners")),
            announcements = parseAnnouncements(initData.getJSONArray("announcements"))
        )
    }

    private suspend fun verifyLogin(): Boolean {
        val token = prefs.getString("jwt_token", null) ?: return false

        val request = Request.Builder()
            .url("$baseUrl/api/auth/me")
            .addHeader("Authorization", "Bearer $token")
            .build()

        return try {
            val response = client.newCall(request).execute()
            response.code == 200
        } catch (e: Exception) {
            false
        }
    }

    private fun startHeartbeat() {
        CoroutineScope(Dispatchers.IO).launch {
            while (isActive) {
                delay(60_000)
                try {
                    val userId = prefs.getInt("user_id", 0)
                    if (userId > 0) {
                        val json = JSONObject().put("userId", userId)
                        val request = Request.Builder()
                            .url("$baseUrl/api/online-users")
                            .post(json.toRequestBody("application/json".toMediaType()))
                            .build()
                        client.newCall(request).execute().close()
                    }
                } catch (_: Exception) {}
            }
        }
    }
}

data class InitResult(
    val clientToken: String,
    val onlineCount: Int,
    val banners: List<Banner>,
    val announcements: List<Announcement>,
    val isLoggedIn: Boolean
)
```

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| — | 200 | 请求成功，业务结果以 `success` 为准 | 正常处理返回数据 |
| — | 400 | 请求参数错误（如缺少 `device_id`、`userId`） | 校验参数后重试，不要原样重发 |
| — | 401 | 未认证或登录态失效 | 清除本地登录 token，跳转登录页 |
| — | 403 | 无权限访问该资源 | 提示用户无权限，不重试 |
| — | 404 | 资源不存在 | 检查路径与查询参数 |
| — | 500 | 服务器错误 | 指数退避重试（建议最多 3 次），仍失败则使用本地缓存或默认值 |

业务失败响应体中的 `error` 字段携带具体错误描述，可直接用于日志记录或兜底提示。

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-12-12 | 首次整理发布：统一文档结构，覆盖客户端注册与查询、在线人数与心跳、广告轮播、公告通知共 6 个接口；示例域名、邮箱与凭证统一改为占位符 |
