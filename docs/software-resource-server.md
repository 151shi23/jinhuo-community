# 软件资源分发服务端约定

> 一句话定位：面向服务端维护者与接入方，说明资源分发的文件包模型、序号与版本语义、校验规则、下载授权、限流与幂等约定；具体字段的 App 端接入指南见 `software-resource-api.md`。

## 文档信息

| 项 | 内容 |
|----|------|
| 文档版本 | v3.0 |
| 适用范围 | 资源分发服务的对外契约与服务端处理约定：包清单查询、直链签发、直链下载，以及资源包与包内文件的维护规则 |
| 更新日期 | 2026-12-12 |
| 关联文档 | App 端接入指南 `software-resource-api.md`；签名协议与激活码体系 `activation-api.md` |

## 1. 概述

资源分发服务为客户端提供统一的运行时资源下发能力：字体、贴纸、转场视频、功能资源包等均可按同一套模型发布与下载。

| 角色 | 职责 |
|------|------|
| 客户端 | 携带签名拉取清单、换取直链、直连下载并做完整性校验 |
| 管理端 | 创建与维护资源包、上传文件、上下架、查看下载统计 |
| 分发服务 | 校验签名与限流、按 slug 组装包内文件、签发短期直链、记录与统计下载 |

核心模型：

- **一个资源标识（slug）= 一个文件包**，包内可挂任意多个文件，每个文件独立直链、独立计数
- 客户端一次请求即可拿到包内全部文件的直链数组，无需按文件逐个请求
- 服务端只保存文件对象标识，直链按请求实时签发，有效期固定 24 小时

## 2. 基础信息

| 项 | 内容 |
|----|------|
| 基础地址 | `https://example.com`（示例地址，实际地址以部署方提供为准） |
| 鉴权方式 | 分发接口使用 HMAC-SHA256 请求签名；管理端使用管理员会话 |
| 请求格式 | `Content-Type: application/json`，`multipart/form-data`（管理端上传） |
| 响应格式 | JSON，结构见 3.1 |
| 下载通道 | 签名直链，标准 HTTP GET |
| 传输协议 | HTTPS |

通用请求头：

| 请求头 | 必填 | 说明 |
|--------|------|------|
| `X-App-Id` | 是 | 客户端凭证标识 |
| `X-Timestamp` | 是 | 毫秒时间戳，允许 ±5 分钟偏差 |
| `X-Nonce` | 是 | 16~64 位随机串，字符集 `[A-Za-z0-9_-]`，一次一用 |
| `X-Signature` | 是 | `HMAC_SHA256(APP_SECRET, timestamp + '\n' + nonce + '\n' + sha256(rawBody))` |
| `X-Client-Type` | 是 | 固定 `software`，用于软件端流量识别；缺失且 UA 带爬虫特征时返回 `BOT_DETECTED` |

## 3. 通用约定

### 3.1 响应结构与成功判定

成功：

```json
{ "success": true, "data": { } }
```

失败：

```json
{ "success": false, "code": "错误码", "message": "错误描述" }
```

- 成功判定以 `success === true` 为准
- 部分业务错误（`INVALID_SLUG`、`RESOURCE_DISABLED`）返回 HTTP 200，客户端不得只依据状态码判断

### 3.2 文件包模型

**资源包**（对外可见字段）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `slug` | string | 资源包标识，全局唯一，格式 `^[a-z0-9][a-z0-9_-]{1,63}$`，客户端按此拉包 |
| `name` | string | 显示名称，≤128 字符 |
| `category` | string | 分类枚举：`software-pack` 功能包 / `data-pack` 数据包 / `plugin` 插件 / `font` 字体 / `sticker` 贴纸 / `transition` 转场 / `other` |
| `description` | string | 描述，可为空 |
| `require_feature` | string \| null | 需要先激活的功能标识，可为空 |
| — | — | 另有上架状态（上架 / 下架）与排序值，仅影响清单可见性与顺序，不对客户端下发 |

**包内文件条目**（对外可见字段）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `seq` | number | 包内序号，从 1 开始，追加时递增，包内唯一 |
| `version_name` | string | 文件标签，恒为 `v{seq}`（向后兼容保留） |
| `file_name` | string | 文件名，包内唯一，服务端已消毒 |
| `file_size_bytes` | number | 文件大小（字节） |
| `file_sha256` | string | SHA256（64 位小写 hex），上传时计算并随元数据下发 |
| `download_count` | number | 该文件累计签发直链次数，逐文件独立 |
| — | — | 另有发布状态（已发布 / 已归档）与 MIME 类型；归档文件不对客户端暴露 |

预留字段（当前不下发、不参与校验）：`changelog`、`min_app_version`、`force_update`。

### 3.3 版本与序号语义

| 场景 | 服务端行为 |
|------|-----------|
| 包内文件名相同（同包内重名） | **替换**：保留原序号与累计下载量，更新内容与 SHA256，发布状态复位为已发布 |
| 包内文件名不同 | **追加**：序号取包内当前最大值 +1 |
| 文件归档后再上传同名文件 | 视为替换，文件重新变为已发布 |
| 单批上传 | 每批 ≤ 50 个文件，逐文件独立处理，单个失败不影响批次内其他文件 |

由此，`seq` 表示「包内文件位次」而非业务版本号；内容变更不改变位次，位次只在新增文件时递增。客户端据此可天然实现差量更新：按 `(file_name, file_sha256)` 判断本地文件是否最新。

### 3.4 校验规则

| 校验项 | 规则 | 失败返回 |
|--------|------|----------|
| 签名 | `body_hash` 必须基于原始请求体字节计算，签名字符串为 `timestamp + '\n' + nonce + '\n' + body_hash` | `SIGNATURE_MISMATCH` |
| 凭证 | `APP_ID` 存在且处于启用状态 | `INVALID_APP_ID` / `APP_DISABLED` |
| 时钟 | `timestamp` 与服务端时差 ≤ ±5 分钟 | `TIMESTAMP_EXPIRED` |
| 重放 | `nonce` 在有效窗口内不得重复 | `REPLAY_DETECTED` / `INVALID_NONCE` |
| `slug` | 去除首尾空白并转小写后匹配 `^[a-z0-9][a-z0-9_-]{1,63}$` | `INVALID_SLUG` |
| 资源包状态 | 必须存在且为上架状态 | `NOT_FOUND` / `RESOURCE_DISABLED` |
| 包内文件 | 至少一个已发布文件；指定 `version_code` 时必须存在且已发布 | `EMPTY_RESOURCE` / `VERSION_NOT_FOUND` |
| 上传类型 | 白名单：字体 `.ttf .otf .woff .woff2`、图片 `.png .jpg .jpeg .webp .gif`、视频 `.mp4 .mov .webm .m4v`、音频 `.mp3`、包体 `.zip .apk .rar` 等 | 单文件失败，返回原因 |
| 上传大小 | 单次表单上传单文件 ≤ 100MB；更大的文件由管理端通过 URL 转存 | 单文件失败，返回原因 |
| 文件名 | 消毒为 ASCII 安全名，去除路径分隔符与穿越片段 | 落库前自动处理 |

校验顺序固定为：签名校验 → 限流 → 参数校验 → 资源状态校验 → 业务处理。

### 3.5 下载授权

- 直链由服务端按请求实时签发，有效期固定 24 小时（`expires_in: 86400`），覆盖弱网大文件场景
- 服务端只持久化文件对象标识，不持久化直链；客户端也不应长期缓存直链，过期后重新换取
- 直链不复用签名头，其自身即授权凭据；过期或失效返回 403/404，客户端重新调用 `download` 即可
- 每个文件独立直链，便于逐文件重试、断点续传与独立统计
- 直链支持 `Range: bytes=offset-` 请求，中断后可对同一链接或新链接续传

### 3.6 限流

| 维度 | 接口 | 限额 |
|------|------|------|
| 客户端 IP | 清单查询 | 30 次/分钟 |
| 客户端 IP | 直链获取 | 20 次/分钟 |
| 客户端凭证 | 清单查询 / 直链获取 | 60 次/分钟 |
| 管理端 | 文件上传与批量导入 | 10 次/分钟 |

窗口均为 60 秒，超出返回 429 `RATE_LIMITED`。网关层对未携带 `X-Client-Type: software` 的请求额外做爬虫特征检测与通用限速。

### 3.7 幂等与并发

| 操作 | 幂等性 | 说明 |
|------|--------|------|
| 同名文件重传 | 幂等 | 结果仍是「包内一个文件」，序号与下载量不变，内容与 SHA256 更新 |
| 不同名文件重复上传 | 非幂等 | 每次追加新序号，客户端应以 `(file_name, file_sha256)` 去重 |
| 重复调用直链获取 | 非幂等 | 每次返回新直链并累加下载计数，客户端应避免无意义轮询 |
| 客户端下载 | 幂等 | 本地已有同名且 SHA256 一致的文件即跳过 |
| 批量导入 | 部分成功 | 逐文件独立提交，返回新增 / 追加 / 替换 / 失败的数量与逐条原因 |

### 3.8 状态与可见性

- 资源包下架后立即从客户端清单与直链获取中消失，恢复上架后重新可见
- 文件归档后不出现在包内文件列表中；归档不影响同包其他文件
- 包内没有已发布文件的资源包不对客户端暴露

### 3.9 审计与统计

- 每次直链签发记录一条下载记录：资源包、文件、客户端凭证、上报用户 ID、上报客户端版本、来源 IP、时间
- 下载量按文件独立累计，可按包、按文件查看
- 管理端的写操作记录操作者、动作与对象标识，便于追溯

### 3.10 功能门控（预留）

`require_feature` 非空时，当前由客户端自行保证先完成激活再下载，服务端不做强校验；后续版本将在直链签发阶段校验对应功能的激活记录，未激活则拒绝签发。

## 4. 接口清单

| 方法 | 路径 | 说明 | 鉴权 |
|------|------|------|------|
| POST | `/api/app/resources/list` | 拉取资源包清单（包级统计，不含直链） | HMAC 签名 |
| POST | `/api/app/resources/download` | 按 slug 换取包内全部文件的签名直链 | HMAC 签名 |
| GET | `{download_url}` | 逐文件直连下载，支持 Range 续传 | 直链自带授权 |

> 资源包与包内文件的维护（创建、编辑、上传、上下架、批量导入）仅对管理员会话开放，不属于对外分发契约；其行为规则见 3.2、3.3、3.4。

## 5. 接口详情

### 5.1 拉取资源包清单

`POST /api/app/resources/list`

**功能说明**：返回已上架资源包的包级统计，不含下载链接。

请求参数：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `category` | string | 否 | 按分类过滤，非法值忽略 |
| `slugs` | string[] | 否 | 只查询指定资源包，最多取前 50 个；全部非法时视为未过滤 |

请求示例：

```json
{ "category": "font", "slugs": ["mc-ui-pack"] }
```

成功响应字段（`data.resources[]`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `slug` | string | 资源包标识 |
| `name` | string | 显示名称 |
| `category` | string | 分类枚举 |
| `description` | string | 描述 |
| `require_feature` | string \| null | 建议先激活的功能标识 |
| `file_count` | number | 包内已发布文件数 |
| `total_size_bytes` | number | 包内文件总大小 |
| `files_updated_at` | string | 包内容最近更新时间（`YYYY-MM-DD HH:mm`，UTC+8） |

成功响应示例：

```json
{
  "success": true,
  "data": {
    "resources": [
      {
        "slug": "mc-ui-pack",
        "name": "MC UI 素材包",
        "category": "sticker",
        "description": "主界面按钮与图标素材",
        "require_feature": null,
        "file_count": 3,
        "total_size_bytes": 2048000,
        "files_updated_at": "2026-10-09 15:20"
      }
    ]
  }
}
```

失败响应示例：

```json
{ "success": false, "code": "RATE_LIMITED", "message": "请求过于频繁" }
```

服务端规则：

- 仅返回上架资源包，空包（无已发布文件）被过滤
- 排序按排序值升序，其次按创建顺序，单次最多 200 个包
- 不返回任何直链，避免清单被缓存后链接过期

### 5.2 获取包内文件直链

`POST /api/app/resources/download`

**功能说明**：按 `slug` 一次换取包内全部已发布文件的签名直链；指定 `version_code` 时只返回该文件。

请求参数：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `slug` | string | 是 | 资源包标识，服务端 trim 并转小写后校验格式 |
| `version_code` | number | 否 | 缺省返回包内全部已发布文件；指定时仅返回该序号文件 |
| `user_id` | number | 否 | 社区用户 ID，仅统计，正整数才记录 |
| `app_version_code` | number | 否 | 客户端当前版本号，仅统计 |

请求示例：

```json
{ "slug": "mc-ui-pack", "version_code": 2, "user_id": 10086, "app_version_code": 45 }
```

成功响应字段（`data`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `slug` | string | 资源包标识 |
| `name` | string | 显示名称 |
| `require_feature` | string \| null | 需要先激活的功能标识 |
| `total_files` | number | 返回文件数 |
| `total_size_bytes` | number | 返回文件总大小 |
| `expires_in` | number | 直链有效期（秒），固定 86400 |
| `files` | object[] | 按包内序号升序的文件数组 |
| `files[].file_id` | number | 文件 ID |
| `files[].seq` | number | 包内序号 |
| `files[].version_name` | string | 文件标签 `v{seq}` |
| `files[].file_name` | string | 保存用文件名 |
| `files[].file_size_bytes` | number | 文件大小 |
| `files[].file_sha256` | string | 文件 SHA256 |
| `files[].download_url` | string | 签名直链 |

成功响应示例（缺省模式）：

```json
{
  "success": true,
  "data": {
    "slug": "mc-ui-pack",
    "name": "MC UI 素材包",
    "require_feature": null,
    "total_files": 3,
    "total_size_bytes": 2048000,
    "expires_in": 86400,
    "files": [
      {
        "file_id": 101,
        "seq": 1,
        "version_name": "v1",
        "file_name": "btn_home.png",
        "file_size_bytes": 10240,
        "file_sha256": "ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12",
        "download_url": "https://example.com/download/signed-token-1"
      },
      {
        "file_id": 102,
        "seq": 2,
        "version_name": "v2",
        "file_name": "btn_back.png",
        "file_size_bytes": 8192,
        "file_sha256": "cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12cd34",
        "download_url": "https://example.com/download/signed-token-2"
      }
    ]
  }
}
```

指定 `version_code` 时 `data` 结构不变，`files` 为单元素数组，HTTP 状态仍为 200。

失败响应示例：

```json
{ "success": false, "code": "EMPTY_RESOURCE", "message": "该资源包暂无可下载文件" }
```

服务端处理顺序：

```text
签名校验 → 限流 → slug 校验 → 资源包存在性与上架状态检查
        → 查询包内已发布文件（按序号升序）→ 逐文件签发 24h 直链
        → 写下载记录 → 逐文件下载量累加
```

要点：

- 空请求体可通过（签名按空串计算），但缺 `slug` 返回 `INVALID_SLUG`
- 每次调用都会签发新直链并累加计数，客户端不应高频轮询
- `require_feature` 仅作提示，服务端暂不强制校验

### 5.3 直链下载

`GET {download_url}`

**功能说明**：按直链下载单个文件，无需签名头。

请求示例：

```http
GET /download/signed-token-1 HTTP/1.1
Host: example.com
Range: bytes=0-
```

约定：

- 直链自身即授权凭据，不校验签名头
- 支持 `Range: bytes=offset-`，服务端不参与转发，由下载通道直接响应
- 过期或失效返回 403/404，客户端重新调用 5.2 换取新直链
- 客户端保存路径只使用 `file_name` 本身，避免路径穿越

## 6. 错误码

| 错误码 | HTTP 状态 | 说明 | 处理建议 |
|--------|-----------|------|----------|
| `MISSING_SIGNATURE` | 401 | 缺少任一签名头 | 客户端补齐签名头 |
| `INVALID_APP_ID` | 401 | 凭证格式非法或不存在 | 核对签发的 `APP_ID` |
| `TIMESTAMP_EXPIRED` | 401 | 时差超过 ±5 分钟 | 校准时钟后重试 |
| `INVALID_NONCE` | 401 | `nonce` 不符合 16~64 位字符集要求 | 重新生成随机串 |
| `REPLAY_DETECTED` | 401 | `nonce` 重复使用 | 每次请求使用新 `nonce` |
| `SIGNATURE_MISMATCH` | 401 | 签名不匹配 | 核对签名串拼接顺序与请求体字节一致性 |
| `APP_DISABLED` | 403 | 凭证已停用 | 联系管理员确认状态 |
| `BOT_DETECTED` | 403 | 请求带爬虫特征被拦截 | 携带合规 UA 与 `X-Client-Type: software` |
| `INVALID_SLUG` | 200 | `slug` 格式非法 | 按格式要求修正入参 |
| `RESOURCE_DISABLED` | 200 | 资源包已下架 | 从清单中移除，或稍后重试 |
| `NOT_FOUND` | 404 | 资源包不存在或已删除 | 重新拉取清单 |
| `EMPTY_RESOURCE` | 404 | 包内没有已发布文件 | 提示暂无可用文件 |
| `VERSION_NOT_FOUND` | 404 | 指定序号的文件不存在或已归档 | 去掉 `version_code` 重新获取 |
| `RATE_LIMITED` | 429 | 触发限流 | 退避重试并降低频率 |
| `SERVER_ERROR` | 500 | 服务端异常 | 稍后重试，持续失败联系维护方 |

## 7. 版本变更

| 版本 | 日期 | 变更内容 |
|------|------|----------|
| v1.0 | 2026-10-04 | 首版分发能力：资源包与单文件版本模型、签名直链下载、逐文件下载统计 |
| v2.0 | 2026-10-08 | 增加批量智能导入与按扩展名自动归类、包级统计与上下架管理 |
| v3.0 | 2026-12-12 | 文件包模型：一个 slug 对应一个文件包，`download` 一次返回包内全部文件直链，清单聚合包级统计，同名替换 / 不同名追加；文档抽象为对外分发约定 |
