# 烬火社区 - 移动端开发者 API 文档

> 本文档面向安卓/iOS/Flutter 等移动端开发者，涵盖客户端标识、在线状态、广告轮播、公告通知四大核心接口。

---

## 基础信息

| 项目 | 说明 |
|------|------|
| Base URL | `https://你的域名` |
| 协议 | HTTPS |
| 数据格式 | JSON |
| 字符编码 | UTF-8 |

### 通用请求头

| Header | 必填 | 说明 |
|--------|------|------|
| `Content-Type` | 是 | `application/json` |
| `Authorization` | 否 | `Bearer <token>` 登录后携带 |
| `X-Client-Platform` | 建议 | `android` / `ios` / `flutter` |
| `X-Client-Version` | 建议 | 应用版本号，如 `1.0.0` |
| `X-Device-ID` | 建议 | 设备唯一标识 |

### 通用响应格式

```json
{
  "success": true,
  "data": { ... }
}
```

错误响应：
```json
{
  "success": false,
  "error": "错误描述"
}
```

### HTTP 状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 成功 |
| 400 | 参数错误 |
| 401 | 未认证（需登录） |
| 403 | 无权限 |
| 404 | 资源不存在 |
| 500 | 服务器错误 |

---

## 一、客户端注册与标识

### 1.1 设备注册（应用启动时调用）

**POST** `/api/client/register`

> 应用每次启动时调用此接口，注册/更新设备信息。接口会返回客户端 token 和初始化数据（在线人数、广告、公告），一次调用完成所有初始化。

#### 请求体

```json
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

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `device_id` | string | **是** | 设备唯一标识（Android 推荐用 `Settings.Secure.ANDROID_ID`） |
| `platform` | string | 否 | 平台标识：`android`（默认）、`ios`、`flutter` |
| `app_version` | string | 否 | 应用版本号 |
| `os_version` | string | 否 | 系统版本号 |
| `device_model` | string | 否 | 设备型号 |
| `device_brand` | string | 否 | 设备品牌 |
| `screen_width` | int | 否 | 屏幕宽度（px） |
| `screen_height` | int | 否 | 屏幕高度（px） |
| `user_id` | int | 否 | 已登录用户的 ID（未登录不传） |

#### 响应

```json
{
  "success": true,
  "data": {
    "client_token": "client_android_a1b2c3d4_m1abc_7x9k2p4q",
    "device_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "platform": "android",
    "registered_at": "2025-01-15T10:30:00.000Z"
  },
  "init_data": {
    "online_count": 42,
    "banners": [
      {
        "id": 1,
        "title": "春季活动",
        "description": "参与活动赢取火币",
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
        "createdAt": "2025-01-15T08:00:00.000Z"
      }
    ],
    "server_time": "2025-01-15T10:30:00.000Z"
  }
}
```

#### 字段说明

| 字段 | 说明 |
|------|------|
| `data.client_token` | 客户端标识 token，后续请求可放在 `X-Client-Token` 头中 |
| `data.device_id` | 设备 ID（原样返回） |
| `data.platform` | 平台标识 |
| `init_data.online_count` | 当前在线人数 |
| `init_data.banners` | 广告/轮播图列表 |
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

---

### 1.2 查询设备状态

**GET** `/api/client/register?device_id=xxx`

> 查询设备是否已注册。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `device_id` | string | 是 | 设备唯一标识 |

#### 响应（已注册）

```json
{
  "success": true,
  "exists": true,
  "device": {
    "device_id": "a1b2c3d4-...",
    "platform": "android",
    "client_token": "client_android_...",
    "app_version": "1.0.0",
    "device_model": "Pixel 7",
    "device_brand": "Google",
    "user_id": 123,
    "is_active": true,
    "last_active_at": "2025-01-15T10:30:00.000Z",
    "created_at": "2025-01-10T08:00:00.000Z"
  }
}
```

#### 响应（未注册）

```json
{
  "success": true,
  "exists": false,
  "message": "设备未注册，请调用 POST 注册"
}
```

---

## 二、在线人数

### 2.1 获取在线人数

**GET** `/api/online-users`

> 获取当前在线人数和在线用户列表。无需认证。

#### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `withUsers` | string | 否 | 设为 `true` 时返回在线用户列表 |

#### 响应（仅人数）

```
GET /api/online-users
```

```json
{
  "success": true,
  "onlineCount": 42,
  "onlineUsers": [],
  "lastUpdate": "2025-01-15T10:30:00.000Z"
}
```

#### 响应（含用户列表）

```
GET /api/online-users?withUsers=true
```

```json
{
  "success": true,
  "onlineCount": 42,
  "onlineUsers": [
    {
      "id": 1,
      "username": "张三",
      "email": "zhangsan@example.com",
      "experience": 1500,
      "isAdmin": false,
      "lastActive": "2025-01-15T10:29:00.000Z"
    }
  ],
  "lastUpdate": "2025-01-15T10:30:00.000Z"
}
```

#### 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `onlineCount` | int | 当前在线人数（5分钟内有活跃） |
| `onlineUsers` | array | 在线用户列表（仅 `withUsers=true` 时返回） |
| `onlineUsers[].id` | int | 用户 ID |
| `onlineUsers[].username` | string | 用户名 |
| `onlineUsers[].experience` | int | 经验值 |
| `onlineUsers[].isAdmin` | boolean | 是否管理员 |
| `onlineUsers[].lastActive` | string | 最后活跃时间 |

---

### 2.2 心跳更新（保持在线状态）

**POST** `/api/online-users`

> 已登录用户定期发送心跳（建议每 60 秒一次），保持在线状态。5 分钟无心跳自动离线。

#### 请求体

```json
{
  "userId": 123
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `userId` | int | 是 | 用户 ID |

#### 响应

```json
{
  "success": true,
  "message": "心跳更新成功"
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
        delay(60_000) // 60秒
    }
}

// 退出登录时取消
heartbeatJob.cancel()
```

---

## 三、广告/轮播图

### 3.1 获取广告列表

**GET** `/api/banners`

> 获取所有启用的广告/轮播图。无需认证。适用于首页轮播、开屏广告等场景。

#### 请求参数

无

#### 响应

```json
{
  "success": true,
  "banners": [
    {
      "id": 1,
      "title": "春季活动",
      "description": "参与活动赢取火币",
      "imageUrl": "https://example.com/banner1.jpg",
      "link": "/events/spring",
      "isActive": true,
      "displayOrder": 1,
      "createdAt": "2025-01-10T08:00:00.000Z"
    },
    {
      "id": 2,
      "title": "新版本更新",
      "description": "V2.0 全新上线",
      "imageUrl": "https://example.com/banner2.jpg",
      "link": "https://example.com/update",
      "isActive": true,
      "displayOrder": 2,
      "createdAt": "2025-01-12T10:00:00.000Z"
    }
  ]
}
```

#### 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | int | 广告 ID |
| `title` | string | 广告标题 |
| `description` | string | 广告描述 |
| `imageUrl` | string | 图片 URL（完整地址） |
| `link` | string | 点击跳转链接（可能是站内路径或外部 URL） |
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

---

## 四、公告通知

### 4.1 获取公告列表

**GET** `/api/announcements`

> 获取所有启用的公告。无需认证。适用于首页公告弹窗、公告列表等场景。

#### 请求参数

无

#### 响应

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
      "createdAt": "2025-01-15T08:00:00.000Z"
    },
    {
      "id": 2,
      "title": "新功能上线",
      "content": "赛事系统已上线，快来体验吧！",
      "type": "info",
      "priority": 5,
      "isActive": true,
      "createdAt": "2025-01-14T10:00:00.000Z"
    }
  ]
}
```

#### 字段说明

| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | int | 公告 ID |
| `title` | string | 公告标题 |
| `content` | string | 公告内容（支持 Markdown） |
| `type` | string | 公告类型：`info`（信息）、`warning`（警告）、`success`（成功）、`error`（错误） |
| `priority` | int | 优先级（数字越大越靠前） |
| `isActive` | boolean | 是否启用 |
| `createdAt` | string | 创建时间 |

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

---

## 五、应用启动流程（推荐）

以下是安卓应用启动时的推荐调用流程：

```
应用启动
  │
  ├─ 1. POST /api/client/register  ──→ 获取 client_token + init_data
  │     ├─ 保存 client_token 到 SharedPreferences
  │     ├─ 显示在线人数
  │     ├─ 加载轮播图
  │     └─ 显示公告弹窗
  │
  ├─ 2. 检查本地是否有 JWT token
  │     ├─ 有 → GET /api/auth/me 验证 token 有效性
  │     │     ├─ 有效 → 进入主页（已登录状态）
  │     │     └─ 无效 → 清除 token，进入登录页
  │     └─ 无 → 进入登录页
  │
  └─ 3. 启动心跳定时器（已登录时）
        └─ 每 60 秒 POST /api/online-users
```

### 完整启动代码示例

```kotlin
class AppInitializer(private val context: Context) {
    
    private val client = OkHttpClient()
    private val prefs = context.getSharedPreferences("app", Context.MODE_PRIVATE)
    private val baseUrl = "https://你的域名"
    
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

---

## 六、接口汇总表

| 接口 | 方法 | 认证 | 说明 |
|------|------|------|------|
| `/api/client/register` | POST | 否 | 设备注册/标识（启动时调用） |
| `/api/client/register?device_id=xxx` | GET | 否 | 查询设备状态 |
| `/api/online-users` | GET | 否 | 获取在线人数 |
| `/api/online-users` | POST | 否 | 心跳更新（保持在线） |
| `/api/banners` | GET | 否 | 获取广告/轮播图 |
| `/api/announcements` | GET | 否 | 获取公告列表 |

---

## 七、注意事项

### 7.1 设备标识
- Android 推荐使用 `Settings.Secure.ANDROID_ID` 作为设备标识
- 不要使用 IMEI（需要权限且 Android 10+ 已限制）
- 如果用户清除应用数据，`device_id` 会重新生成

### 7.2 Token 管理
- `client_token`：设备标识 token，不需要放在 Authorization 头中
- `jwt_token`：用户登录 token，放在 `Authorization: Bearer xxx` 头中
- 两者是不同的 token，不要混淆

### 7.3 心跳频率
- 建议每 60 秒发送一次心跳
- 应用进入后台时暂停心跳，回到前台时恢复
- 5 分钟无心跳自动离线

### 7.4 图片加载
- `banners[].imageUrl` 是完整 URL，可直接用 Glide/Coil 加载
- 建议使用缓存策略，避免重复下载

### 7.5 公告类型与 UI 映射

| type | 含义 | 建议 UI |
|------|------|---------|
| `info` | 普通信息 | 蓝色图标，普通弹窗 |
| `warning` | 警告 | 橙色图标，醒目弹窗 |
| `success` | 成功 | 绿色图标 |
| `error` | 错误 | 红色图标，紧急弹窗 |

### 7.6 错误处理
- 所有接口失败时不应阻塞应用启动
- 网络错误时显示缓存数据或默认值
- 建议设置 10 秒超时
