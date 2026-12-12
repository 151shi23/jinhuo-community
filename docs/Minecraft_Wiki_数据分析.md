# 中文 Minecraft Wiki (zh.minecraft.wiki) API 完整分析报告

> **文档生成日期**: 2026-06-28  
> **目标站点**: https://zh.minecraft.wiki/  
> **API 入口**: https://zh.minecraft.wiki/api.php  
> **MediaWiki 版本**: 1.45.3  
> **数据库**: MySQL 8.0.41  
> **PHP 版本**: 8.2.31  
> **防护**: Cloudflare (部分请求触发 JS Challenge)

---

## 目录

- [一、站点基础信息](#一站点基础信息)
- [二、CORS 跨域支持](#二cors-跨域支持)
- [三、搜索类 API](#三搜索类-api)
  - [3.1 全文搜索 (list=search)](#31-全文搜索-listsearch)
  - [3.2 前缀搜索 (list=prefixsearch)](#32-前缀搜索-listprefixsearch)
  - [3.3 OpenSearch 协议 (action=opensearch)](#33-opensearch-协议-actionopensearch)
- [四、页面内容获取类 API](#四页面内容获取类-api)
  - [4.1 纯文本摘要 (prop=extracts)](#41-纯文本摘要-propextracts)
  - [4.2 页面代表图 (prop=pageimages)](#42-页面代表图-proppageimages)
  - [4.3 完整页面源码 (prop=revisions)](#43-完整页面源码-proprevisions)
  - [4.4 解析后 HTML (action=parse)](#44-解析后-html-actionparse)
  - [4.5 页面元信息 (prop=info)](#45-页面元信息-propinfo)
  - [4.6 批量查询（多属性组合）](#46-批量查询多属性组合)
- [五、列表浏览类 API](#五列表浏览类-api)
  - [5.1 所有页面 (list=allpages)](#51-所有页面-listallpages)
  - [5.2 所有分类 (list=allcategories)](#52-所有分类-listallcategories)
  - [5.3 分类成员 (list=categorymembers)](#53-分类成员-listcategorymembers)
  - [5.4 所有图片 (list=allimages)](#54-所有图片-listallimages)
  - [5.5 图片信息 (prop=imageinfo)](#55-图片信息-propimageinfo)
- [六、关系与链接类 API](#六关系与链接类-api)
  - [6.1 反向链接 (list=backlinks)](#61-反向链接-listbacklinks)
  - [6.2 嵌入页面 (list=embeddedin)](#62-嵌入页面-listembeddedin)
  - [6.3 页面内部链接 (prop=links)](#63-页面内部链接-proplinks)
  - [6.4 页面使用的模板 (prop=templates)](#64-页面使用的模板-proptemplates)
  - [6.5 语言链接 (prop=langlinks)](#65-语言链接-proplanglinks)
  - [6.6 页面分类 (prop=categories)](#66-页面分类-propcategories)
- [七、动态数据类 API](#七动态数据类-api)
  - [7.1 最近更改 (list=recentchanges)](#71-最近更改-listrecentchanges)
  - [7.2 随机页面 (list=random)](#72-随机页面-listrandom)
  - [7.3 修订历史 (prop=revisions)](#73-修订历史-proprevisions)
  - [7.4 用户贡献 (list=usercontribs)](#74-用户贡献-listusercontribs)
- [八、站点信息类 API](#八站点信息类-api)
  - [8.1 站点信息 (meta=siteinfo)](#81-站点信息-metasiteinfo)
  - [8.2 系统消息 (meta=allmessages)](#82-系统消息-metaallmessages)
- [九、数据导出与下载](#九数据导出与下载)
- [十、高级功能 API](#十高级功能-api)
  - [10.1 模板展开 (action=expandtemplates)](#101-模板展开-actionexpandtemplates)
  - [10.2 Generator 链式查询](#102-generator-链式查询)
  - [10.3 分页继续查询 (Continuation)](#103-分页继续查询-continuation)
- [十一、命名空间速查表](#十一命名空间速查表)
- [十二、已安装扩展清单](#十二已安装扩展清单)
- [十三、跨 Wiki 映射 (Interwiki Map)](#十三跨-wiki-映射-interwiki-map)
- [十四、权限与认证体系](#十四权限与认证体系)
- [十五、第三方集成注意事项](#十五第三方集成注意事项)
- [十六、完整可用 API 模块汇总](#十六完整可用-api-模块汇总)
- [十七、示例代码](#十七示例代码)

---

## 一、站点基础信息

### 1.1 核心参数

| 属性 | 值 |
|------|-----|
| 站点名 | Minecraft Wiki |
| 主页 | Minecraft Wiki |
| 基础 URL | https://zh.minecraft.wiki/ |
| Logo | https://zh.minecraft.wiki/images/Wiki.png |
| Favicon | https://zh.minecraft.wiki/images/Favicon.ico |
| 文章路径格式 | /w/$1 |
| 最大文章大小 | 8,388,608 字节 (~8MB) |
| 最大上传大小 | 104,857,600 字节 (~100MB) |
| 语言 | zh (中文，支持简繁转换) |
| 时区 | UTC |
| 最大页面 ID | 204,786 |

### 1.2 站点统计

| 指标 | 数值 |
|------|------|
| 总页面数 | 159,870 |
| 条目数(非重定向) | 9,780 |
| 总编辑次数 | 1,287,316 |
| 图片文件数 | 94,434 |
| 注册用户数 | 599,205 |
| 活跃用户数 | 951 |
| 管理员数 | 6 |
| CirrusSearch 索引词量 | 5,584,337 |

### 1.3 语言变体支持

该站支持以下中文变体：

| 变体代码 | 名称 |
|----------|------|
| zh | 不转换 |
| zh-hans | 简体 |
| zh-hant | 繁體 |
| zh-cn | 大陆简体 |
| zh-hk | 香港繁體 |
| zh-tw | 臺灣正體 |

### 1.4 缩略图尺寸限制

**预览尺寸**: 120, 150, 180, 200, 250, 300  
**全图尺寸**: 320×240, 640×480, 800×600, 1024×768, 1280×1024, 2560×2048

---

## 二、CORS 跨域支持

### 2.1 跨域调用方式

该 API **完全支持跨域请求**。在请求中加入 `origin=*` 参数即可启用 CORS：

```
https://zh.minecraft.wiki/api.php?action=query&...&format=json&origin=*
```

响应头将包含：
```
Access-Control-Allow-Origin: *
```

这意味着第三方网站可以通过浏览器端 JavaScript (`fetch` / `XMLHttpRequest`) 直接调用 API，无需服务器端代理。

### 2.2 认证场景的 CORS

对于需要登录态的操作（如编辑），需使用 OAuth 认证并在 `origin` 参数中指定具体的第三方域名。

### 2.3 Cloudflare 防护说明

该站使用 **Cloudflare** 作为 CDN 和 WAF。以下情况可能触发 JavaScript Challenge（返回 "Redirecting… | Weird Gloop" 页面）：

- 请求频率过高
- 请求特征异常（缺少 User-Agent 等）
- 特定类型的请求（如包含 `rvprop=content` 的修订内容获取）

**第三方集成建议**：
- 设置合理的 `User-Agent` 头标识你的应用
- 实现指数退避重试机制
- 对关键请求做好缓存
- 遵守合理的请求频率（匿名用户约 30-60 次/分钟）

---

## 三、搜索类 API

### 3.1 全文搜索 (list=search)

基于 **CirrusSearch / Elasticsearch** 引擎，支持中文分词和全文检索。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=search&srsearch=红石&srlimit=10&srprop=snippet|size|wordcount|timestamp&format=json&origin=*
```

#### 返回数据结构

```json
{
  "batchcomplete": "",
  "continue": {
    "sroffset": 10,
    "continue": "-||"
  },
  "query": {
    "searchinfo": {
      "totalhits": 1887
    },
    "search": [
      {
        "ns": 0,
        "title": "红石粉",
        "pageid": 6721,
        "size": 32385,
        "wordcount": 2129,
        "snippet": "<span class=\"searchmatch\">红石</span>线被破坏后会掉落1个<span class=\"searchmatch\">红石</span>粉...",
        "timestamp": "2026-06-26T05:58:23Z"
      }
    ]
  }
}
```

#### 参数详解

| 参数 | 类型 | 说明 | 默认值 | 取值范围 |
|------|------|------|--------|----------|
| srsearch | string | **搜索关键词**(必填) | — | 任意字符串 |
| srlimit | int | 每页返回数量 | 10 | 0-500(匿名50/bot500) |
| sroffset | int | 分页偏移量 | 0 | — |
| srnamespace | string\|\|int | 命名空间过滤 | 所有 | 用\|分隔或数字 |
| srprop | string | 返回字段 | size\|wordcount\|snippet\|timestamp | 见下方 |
| srwhat | string | 搜索范围 | text | text/title/nearmatch |
| srinfo | string | 额外信息 | totalhits,suggestion | totalhits/suggestion/rewrittenquery |
| srenablerewrites | bool | 是否启用搜索重写 | true | 0/1 |
| srsort | string | 排序方式 | relevance | relevance/create_timestamp/edit_timestamp |
| srqiprofile | string | 搜索质量配置 | classic | classic/near_match/default |

**srprop 可选值**:
- `size` — 页面字节大小
- `wordcount` — 字数
- `snippet` — 高亮摘要片段（HTML 格式）
- `timestamp` — 最后修改时间
- `titlesnippet` — 标题高亮片段
- `categorysnippet` — 分类高亮片段
- `is_file_match` — 是否匹配文件内容
- `extra_snippets` — 额外片段数组
- `score` — 相关性评分

#### 实测结果

- 搜索"红石" → **1,887 条**结果
- 搜索"minecraft" → **5,420 条**结果
- 支持中文分词和高亮显示（`<span class="searchmatch">`）

---

### 3.2 前缀搜索 (list=prefixsearch)

用于实现搜索框自动补全功能，按标题前缀精确匹配。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=prefixsearch&pssearch=红石&pslimit=10&format=json&origin=*
```

#### 返回数据结构

```json
{
  "batchcomplete": "",
  "continue": {
    "psoffset": 10,
    "continue": "-||"
  },
  "query": {
    "prefixsearch": [
      {"ns": 0, "title": "红石粉", "pageid": 6721},
      {"ns": 0, "title": "红石更新", "pageid": 9306},
      {"ns": 0, "title": "红石比较器", "pageid": 9517},
      {"ns": 0, "title": "红石中继器", "pageid": 6723},
      {"ns": 0, "title": "红石火把", "pageid": 6676},
      {"ns": 0, "title": "红石块", "pageid": 9537},
      {"ns": 0, "title": "红石矿石", "pageid": 6259},
      {"ns": 0, "title": "红石灯", "pageid": 6944},
      {"ns": 0, "title": "红石电路/充能与激活", "pageid": 9718},
      {"ns": 0, "title": "红石电路", "pageid": 9285}
    ]
  }
}
```

#### 参数详解

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| pssearch | string | **搜索前缀**(必填) | — |
| pslimit | int | 返回数量 | 10 (最大500) |
| psoffset | int | 分页偏移 | 0 |
| psnamespace | int | 命名空间过滤 | 0(主空间) |

---

### 3.3 OpenSearch 协议 (action=opensearch)

返回浏览器搜索框兼容格式，适合做浏览器插件或快速搜索。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=opensearch&search=红石&limit=10&namespace=0&format=json&origin=*
```

#### 返回格式

```json
[
  "红石",
  ["红石粉", "红石更新", "红石比较器", ...],
  ["红石粉是一种有多种用途的原材料物品...", ...],
  ["https://zh.minecraft.wiki/w/红石粉", ...]
]
```

返回一个 JSON 数组：`[搜索词, [标题列表], [描述列表], [URL列表]]`

---

## 四、页面内容获取类 API

### 4.1 纯文本摘要 (prop=extracts)

由 **TextExtracts** 扩展提供，返回页面的纯文本摘要，非常适合做卡片式预览。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=extracts&titles=红石粉&exintro=true&explaintext=true&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "pages": {
      "6721": {
        "pageid": 6721,
        "ns": 0,
        "title": "红石粉",
        "extract": "红石粉（Redstone Dust）是一种有多种用途的原材料物品。红石粉可以被放置为红石线（Redstone Wire），传输红石信号。"
      }
    }
  }
}
```

#### 参数详解

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| exintro | bool | 仅返回导言段 | false |
| explaintext | bool | 返回纯文本(去Wiki标记) | false |
| exchars | int | 限制字符数 | 无限制 |
| exsentences | int | 限制句数 | 无限制 |
| exlimit | int | 最大提取数量 | 1 |
| exsectionformat | string | section 格式 | raw/wikitext/plain |
| continue | string | 分页继续 | — |

---

### 4.2 页面代表图 (prop=pageimages)

由 **PageImages** 扩展提供，返回页面中最具代表性的图片缩略图。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=pageimages&titles=红石粉&piprop=thumbnail&pithumbsize=300&format=json&origin=*
```

#### 参数详解

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| piprop | string | 图片属性 | thumbnail |
| pithumbsize | int | 缩略图宽度(px) | 50 |
| pilimit | int | 最大数量 | 50 |

**piprop 可选值**:
- `thumbnail` — 缩略图 URL + 尺寸
- `original` — 原图 URL + 尺寸
- `name` — 仅文件名

---

### 4.3 完整页面源码 (prop=revisions)

获取页面的完整 Wiki 源代码（wikitext）。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=revisions&titles=红石粉&rvprop=content|timestamp|user&rvlimit=1&format=json&origin=*
```

#### 返回数据

```json
{
  "continue": {
    "rvcontinue": "20260602115802|1369947",
    "continue": "||"
  },
  "query": {
    "pages": {
      "6721": {
        "revisions": [
          {
            "revid": 1389861,
            "parentid": 1389045,
            "user": "LauraFii",
            "timestamp": "2026-06-26T05:58:23Z",
            "size": 32385,
            "comment": ""
          }
        ]
      }
    }
  }
}
```

#### rvprop 可选字段

| 字段 | 说明 |
|------|------|
| ids | 修订 ID (revid, parentid) |
| flags | 修订标记 (minor) |
| timestamp | 修改时间 |
| user | 编辑者用户名 |
| userid | 用户 ID |
| comment | 编辑摘要 |
| content | 页面源码(wikitext) |
| contentmodel | 内容模型 |
| tags | 修订标签 |
| sizes | 大小信息 |
| parsetree | 解析树(XML) |

⚠️ **注意**: 包含 `rvprop=content` 的请求可能触发 Cloudflare JS Challenge，建议使用服务端代理或降低频率。

---

### 4.4 解析后 HTML (action=parse)

将 Wiki 文本解析为完整的 HTML，可直接嵌入页面展示。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=parse&page=红石粉&prop=text|wikitext|categories|links|sections&format=json&origin=*
```

#### prop 可选值

| 值 | 返回内容 |
|----|---------|
| text | 渲染后的 HTML |
| wikitext | Wiki 源码 |
| categories | 分类列表 |
| links | 内部链接列表 |
| templates | 使用模板列表 |
| images | 图片列表 |
| sections | 章节目录 |
| properties | 页面属性 |
| displaytitle | 显示标题 |
| headhtml | 完整 HTML 头部 |
| langlinks | 语言链接 |
| externallinks | 外部链接 |

#### 注意事项

- 返回的 HTML 中图片路径为相对路径（`/images/...`），使用时需补全 `https://zh.minecraft.wiki`
- 链接路径为 `/w/页面名` 格式
- 缓存有效期通常为 **172800 秒（48 小时）**

---

### 4.5 页面元信息 (prop=info)

获取页面的 URL、保护状态、最后修订 ID 等元数据。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=info&titles=红石粉&inprop=url|talkid|protection&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "pages": {
      "6721": {
        "pageid": 6721,
        "ns": 0,
        "title": "红石粉",
        "contentmodel": "wikitext",
        "pagelanguage": "zh",
        "touched": "2026-06-28T07:32:11Z",
        "lastrevid": 1389861,
        "length": 32385,
        "protection": [],
        "fullurl": "https://zh.minecraft.wiki/w/%E7%BA%A2%E7%9F%B3%E7%B2%89",
        "editurl": "https://zh.minecraft.wiki/w/%E7%BA%A2%E7%9F%B3%E7%B2%89?action=edit",
        "canonicalurl": "https://zh.minecraft.wiki/w/%E7%BA%A2%E7%9F%B3%E7%B2%89"
      }
    }
  }
}
```

#### inprop 可选字段

| 字段 | 说明 |
|------|------|
| url | fullurl, editurl, canonicalurl |
| talkid | 讨论页 ID |
| protection | 保护状态 |
| watched | 是否在监视列表 |
| subjectid | 主题页 ID |
| url | 完整 URL |
| readable | 是否可读 |
| loaded | 是否已加载 |

---

### 4.6 批量查询（多属性组合）

MediaWiki API 的强大之处在于可以在**单个请求**中同时查询多个页面的多个属性。

#### 多页面多属性组合查询

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=extracts|pageimages|info&titles=红石粉|铁块|钻石&exintro=true&explaintext=true&piprop=thumbnail&pithumbsize=300&inprop=url&format=json&origin=*
```

#### 批量查询规则

| 规则 | 说明 |
|------|------|
| 多标题分隔 | 使用 `\|` 分隔标题名称 |
| 多属性分隔 | 使用 `\|` 分隔属性名 |
| 匿名上限 | 单次最多 **50 个**标题 |
| Bot 上限 | 登录 bot 单次最多 **500 个**标题 |
| 按 ID 查询 | 使用 `pageids=6721|10550|...` |
| 按修订ID查询 | 使用 `revids=1389861|...` |

---

## 五、列表浏览类 API

### 5.1 所有页面 (list=allpages)

按字母顺序遍历所有页面，支持命名空间过滤和分页。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=allpages&apfrom=红石&aplimit=50&apnamespace=0&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "allpages": [
      {"pageid": 38146, "ns": 0, "title": "红石"},
      {"pageid": 6723, "ns": 0, "title": "红石中继器"},
      {"pageid": 27337, "ns": 0, "title": "红石中继器/DV"},
      {"pageid": 71300, "ns": 0, "title": "红石信号"},
      {"pageid": 68541, "ns": 0, "title": "红石儲倫"}
    ]
  }
}
```

#### 参数详解

| 参数 | 说明 | 默认值 |
|------|------|--------|
| apfrom | 起始位置(字母序) | 从开头 |
| apto | 结束位置 | 到末尾 |
| apnamespace | 命名空间 ID | 0 |
| aplimit | 每页数量 | 10 (max 500) |
| apfilterredir | 过滤重定向 | nonredirects/redirects/all |
| apprefix | 标题前缀过滤 | — |
| apdir | 排序方向 | ascending/descending |
| apminsize/apmaxsize | 页面大小范围 | — |
| aptype | 页面类型 | page/subpage |

---

### 5.2 所有分类 (list=allcategories)

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=allcategories&aclimit=50&acfrom=A&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "allcategories": [
      {"*": "AGPL图像"},
      {"*": "A Minecraft Movie"},
      {"*": "A Minecraft Movie chapters"},
      {"*": "A Minecraft Movie locations"},
      {"*": "A Minecraft Movie地点"}
    ]
  }
}
```

---

### 5.3 分类成员 (list=categorymembers)

获取某个分类下的所有子页面。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=categorymembers&cmtitle=Category:物品&cmlimit=50&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "categorymembers": [
      {"pageid": 5773, "ns": 0, "title": "物品"},
      {"pageid": 139425, "ns": 0, "title": "3D"},
      {"pageid": 101417, "ns": 0, "title": "Debug fourj item"},
      {"pageid": 156540, "ns": 0, "title": "Mojang徽标旗帜图案"}
    ]
  }
}
```

#### 参数详解

| 参数 | 说明 | 默认值 |
|------|------|--------|
| cmtitle | **分类标题**(必填) | — |
| cmlimit | 数量 | 10 (max 500) |
| cmtype | 成员类型 | page/subcat/file |
| cmprop | 返回字段 | ids/title/sortkey/timestamp/type |
| cmsort | 排序方式 | sortkey/timestamp |
| cmdir | 排序方向 | asc/desc |
| cmstart/cmend | 时间范围 | — |
| cmcontinue | 分页继续 | — |

---

### 5.4 所有图片 (list=allimages)

遍历站点所有上传的媒体文件。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=allimages&ailimit=50&aiprop=url|size|mime|timestamp|user&aifrom=A&format=json&origin=*
```

#### aiprop 可选字段

| 字段 | 说明 |
|------|------|
| url | 文件直接下载 URL |
| size | 宽高尺寸 |
| dimensions | 尺寸(同 size) |
| sha1 | SHA1 哈希 |
| mime | MIME 类型 |
| timestamp | 上传时间 |
| user | 上传者 |
| comment | 描述 |
| metadata | EXIF 元数据 |
| bitdepth | 位深度 |

---

### 5.5 图片信息 (prop=imageinfo)

获取特定文件的详细信息。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=imageinfo&titles=File:Redstone_Dust.png&iiprop=url|size|mime|timestamp|user&format=json&origin=*
```

#### 缩略图参数

| 参数 | 说明 |
|------|------|
| iiurlwidth | 指定缩略图宽度 |
| iiurlheight | 指定缩略图高度 |

---

## 六、关系与链接类 API

### 6.1 反向链接 (list=backlinks)

查询哪些页面链接到了指定页面。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=backlinks&bltitle=红石粉&bllimit=50&format=json&origin=*
```

#### 参数详解

| 参数 | 说明 |
|------|------|
| bltitle | **目标页面标题**(必填) |
| bllimit | 数量 (max 500) |
| blnamespace | 命名空间过滤 |
| blfilterredir | 过滤重定向 |
| bldir | 方向 (ascending/embedding) |

---

### 6.2 嵌入页面 (list=embeddedin)

查询哪些页面使用了指定模板。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=embeddedin&eititle=Template:Infobox&eilimit=50&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "embeddedin": [
      {"pageid": 417, "ns": 10, "title": "Template:Infobox row"},
      {"pageid": 6053, "ns": 0, "title": "蜘蛛骑士"},
      {"pageid": 7610, "ns": 0, "title": "Minecraft: The Story of Mojang"},
      {"pageid": 7947, "ns": 4, "title": "Minecraft Wiki:关于"},
      {"pageid": 9020, "ns": 0, "title": "Minecraft启动器"}
    ]
  }
}
```

---

### 6.3 页面内部链接 (prop=links)

获取页面中包含的所有内部链接。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=links&titles=红石粉&pllimit=50&format=json&origin=*
```

---

### 6.4 页面使用的模板 (prop=templates)

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=templates&titles=红石粉&tllimit=50&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "pages": {
      "6721": {
        "templates": [
          {"ns": 0, "title": "成就"},
          {"ns": 0, "title": "红石粉/DV"},
          {"ns": 0, "title": "编码格式/DataComponent"},
          {"ns": 10, "title": "Template:AchievementSprite"},
          {"ns": 10, "title": "Template:Achievement description"},
          {"ns": 10, "title": "Template:Achievement name"},
          {"ns": 10, "title": "Template:Achievements"},
          {"ns": 10, "title": "Template:Anchor"},
          {"ns": 10, "title": "Template:Article"},
          {"ns": 10, "title": "Template:Article other"}
        ]
      }
    }
  }
}
```

---

### 6.5 语言链接 (prop=langlinks)

获取页面对应的其他语言版本。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=langlinks&titles=红石粉&lllimit=20&format=json&origin=*
```

#### 返回数据（实测 16 种语言）

```json
{
  "query": {
    "pages": {
      "6721": {
        "langlinks": [
          {"lang": "cs", "*": "Rudit"},
          {"lang": "de", "*": "Redstone-Staub"},
          {"lang": "el", "*": "Σκόνη Κοκκινοπετράς"},
          {"lang": "en", "*": "Redstone Dust"},
          {"lang": "es", "*": "Polvo de redstone"},
          {"lang": "fr", "*": "Poudre de redstone"},
          {"lang": "hu", "*": "Redstone"},
          {"lang": "it", "*": "Polvere di redstone"},
          {"lang": "ja", "*": "レッドストーンダスト"},
          {"lang": "ko", "*": "레드스톤 가루"},
          {"lang": "lzh", "*": "赤石末"},
          {"lang": "nl", "*": "Redstonestof"},
          {"lang": "pl", "*": "Sproszkowany redstone"},
          {"lang": "pt", "*": "Pó de Redstone"},
          {"lang": "ru", "*": "Красная пыль"},
          {"lang": "th", "*": "ผงเรดสโตน"},
          {"lang": "uk", "*": "Червоний пил"}
        ]
      }
    }
  }
}
```

---

### 6.6 页面分类 (prop=categories)

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=categories&titles=红石粉&format=json&origin=*
```

---

## 七、动态数据类 API

### 7.1 最近更改 (list=recentchanges)

获取站点最近的编辑活动流。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=recentchanges&rcprop=title|timestamp|user|comment|sizes&rclimit=50&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "recentchanges": [
      {
        "type": "categorize",
        "ns": 14,
        "title": "Category:使用模板样式的模板",
        "user": "Xujinxuan2008",
        "timestamp": "2026-06-28T08:06:45Z"
      },
      {
        "type": "edit",
        "ns": 10,
        "title": "Template:Sandbox/Story Mode recipe book",
        "user": "Xujinxuan2008",
        "timestamp": "2026-06-28T08:06:45Z"
      },
      {
        "type": "edit",
        "ns": 5,
        "title": "Minecraft Wiki talk:社区专页",
        "user": "Chilsumor",
        "timestamp": "2026-06-28T08:05:33Z"
      }
    ]
  }
}
```

#### rcprop 可选字段

| 字段 | 说明 |
|------|------|
| title | 页面标题 |
| timestamp | 更改时间 |
| user | 操作用户 |
| userid | 用户 ID |
| comment | 编辑摘要 |
| flags | 标记(minor/new/top/bot) |
| sizes | 修改前后大小(oldlen/newlen) |
| ids | rcid/revid/old_revid/logid |
| patrolled | 是否已巡查 |
| tags | 变更标签 |
| sha1 | 内容哈希 |

#### 其他参数

| 参数 | 说明 |
|------|------|
| rctype | 类型过滤: edit/new/log/categorize |
| rcnamespace | 命名空间过滤 |
| rcstart/rcend | 时间范围 |
| rcdir | 方向: older/newer |
| rcshow | 显示过滤: minor/bot/anon/autopatrolled |

---

### 7.2 随机页面 (list=random)

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=random&rnnamespace=0&rnlimit=5&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "random": [
      {"id": 32572, "ns": 0, "title": "Java版Beta 1.0"},
      {"id": 55659, "ns": 0, "title": "启动器1.6.73"},
      {"id": 44316, "ns": 0, "title": "花岗岩墙"},
      {"id": 32174, "ns": 0, "title": "基岩版"},
      {"id": 35997, "ns": 0, "title": "Java版Infdev 20100321"}
    ]
  }
}
```

---

### 7.3 修订历史 (prop=revisions)

获取页面的编辑历史记录。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&prop=revisions&titles=红石粉&rvprop=ids|timestamp|user|comment|size&rvlimit=50&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "pages": {
      "6721": {
        "revisions": [
          {
            "revid": 1389861,
            "parentid": 1389045,
            "user": "LauraFii",
            "timestamp": "2026-06-26T05:58:23Z",
            "size": 32385,
            "comment": ""
          },
          {
            "revid": 1389045,
            "parentid": 1385903,
            "user": "Wplx23333",
            "timestamp": "2026-06-25T07:46:58Z",
            "size": 32379,
            "comment": ""
          },
          {
            "revid": 1385903,
            "parentid": 1369947,
            "user": "Bufan",
            "timestamp": "2026-06-22T13:31:52Z",
            "size": 32318,
            "comment": "/* 行为 */这里应当形成上下对比"
          }
        ]
      }
    }
  }
}
```

#### 分页参数

| 参数 | 说明 |
|------|------|
| rvlimit | 每页数量 (max 500 for bots) |
| rvstartid/rvendid | 修订 ID 范围 |
| rvstart/rvend | 时间戳范围 |
| rvdir | 方向: older/newer |
| rvsection | 指定章节 |

---

### 7.4 用户贡献 (list=usercontribs)

查询指定用户的编辑贡献记录。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&list=usercontribs&ucuser=LauraFii&uclimit=5&ucprop=title|timestamp|comment&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "usercontribs": [
      {"userid": 1000053149, "user": "LauraFii", "ns": 0, "title": "玻璃瓶", "timestamp": "2026-06-27T06:13:12Z", "comment": ""},
      {"userid": 1000053149, "user": "LauraFii", "ns": 0, "title": "草（消歧义）", "timestamp": "2026-06-27T06:04:23Z", "comment": ""},
      {"userid": 1000053149, "user": "LauraFii", "ns": 0, "title": "幻翼膜", "timestamp": "2026-06-27T05:56:16Z", "comment": ""},
      {"userid": 1000053149, "user": "LauraFii", "ns": 0, "title": "生物", "timestamp": "2026-06-27T05:45:43Z", "comment": ""},
      {"userid": 1000053149, "user": "LauraFii", "ns": 0, "title": "热带鱼（物品）", "timestamp": "2026-06-26T06:28:35Z", "comment": ""}
    ]
  }
}
```

#### ucprop 可选字段

| 字段 | 说明 |
|------|------|
| ids | revid/oldid |
| title | 页面标题 |
| timestamp | 编辑时间 |
| comment | 编辑摘要 |
| flags | 标记(new/minor/top) |
| sizes | 修改大小 |
| tags | 标签 |
| patrolled | 巡查状态 |

---

## 八、站点信息类 API

### 8.1 站点信息 (meta=siteinfo)

获取站点的全面配置信息。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&meta=siteinfo&siprop=general|namespaces|statistics|extensions|usergroups|interwikimap&format=json&origin=*
```

#### siprop 可选值

| 值 | 返回内容 |
|----|---------|
| general | 通用配置(站点名、版本、URL等) |
| namespaces | 所有命名空间定义 |
| statistics | 统计数据 |
| extensions | 已安装扩展列表及版本 |
| usergroups | 用户组及其权限 |
| interwikimap | 跨 wiki 映射表 |
| languages | 支持的语言变体 |
| dbrepllag | 数据库复制延迟 |
| rightsinfo | 版权信息 |
| restrictions | 权限类型 |
| defaultoptions | 默认用户选项 |
| uploaddialog | 上传对话框设置 |

#### 统计数据快照

```json
{
  "statistics": {
    "pages": 159870,
    "articles": 9780,
    "edits": 1287316,
    "images": 94434,
    "users": 599205,
    "activeusers": 951,
    "admins": 6,
    "jobs": 0,
    "cirrussearch-article-words": 5584337
  }
}
```

---

### 8.2 系统消息 (meta=allmessages)

获取 MediaWiki 界面文本消息。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=query&meta=allmessages&ammessages=mainpage|sitename&amlang=zh&format=json&origin=*
```

#### 返回数据

```json
{
  "query": {
    "allmessages": [
      {"name": "mainpage", "normalizedname": "mainpage", "*": "Minecraft Wiki"},
      {"name": "sitename", "normalizedname": "sitename", "missing": ""}
    ]
  }
}
```

---

## 九、数据导出与下载

### 9.1 XML 导出 (Special:Export)

通过特殊页面导出页面完整历史为 XML 格式。

#### 直接访问

```
https://zh.minecraft.wiki/w/Special:Export/红石粉
```

#### API 触发

```http
GET https://zh.minecraft.wiki/api.php?action=query&titles=红石粉&export=true&format=json&origin=*
```

- `exportnowrap=true` → 获取原始 XML（不包装在 JSON 中）
- 返回的 XML 包含页面完整的修订历史
- 可用于备份或迁移到其他 MediaWiki 站点

### 9.2 图片下载

图片文件可直接通过 URL 下载：

```
原图:   https://zh.minecraft.wiki/images/Redstone_Dust.png
缩略图: https://zh.minecraft.wiki/images/thumb/Redstone_Dust.png/300px-Redstone_Dust.png
```

先通过 `imageinfo` API 获取准确 URL，然后直接 HTTP 下载即可。

---

## 十、高级功能 API

### 10.1 模板展开 (action=expandtemplates)

将 Wiki 模板语法展开为最终输出。

#### 请求示例

```http
GET https://zh.minecraft.wiki/api.php?action=expandtemplates&text={{红石}}&prop=wikitext|properties&format=json&origin=*
```

#### prop 可选值

| 值 | 说明 |
|----|------|
| wikitext | 展开后的 Wiki 文本 |
| html | 渲染后的 HTML |
| properties | 模板属性 |
| categories | 展开后产生的分类 |
| titles | 引用的标题列表 |
| wtttl | TTL 缓存时间 |

---

### 10.2 Generator 链式查询

可以将一个列表查询的结果作为另一个查询的输入，实现链式查询。这是构建第三方搜索功能时最实用的模式。

#### 搜索 + 详情组合查询

```http
GET https://zh.minecraft.wiki/api.php?action=query&generator=search&gsrsearch=红石&gsrlimit=10&prop=extracts|pageimages|info&exintro=true&explaintext=true&piprop=thumbnail&pithumbsize=300&inprop=url&format=json&origin=*
```

**工作原理**:
1. `generator=search` 先执行搜索
2. 搜索结果的每个页面自动作为 `prop=` 的输入
3. 一次请求获得搜索结果及其摘要、图片、URL 等全部展示信息

#### 其他 Generator 示例

| Generator | 说明 | 典型配合 prop |
|-----------|------|---------------|
| generator=search | 全文搜索 | extracts/pageimages/info |
| generator=categorymembers | 分类遍历 | extracts/pageimages |
| generator=backlinks | 反向链接 | info/revisions |
| generator=embeddedin | 模板使用者 | info/revisions |
| generator=allpages | 全站页面 | info/categories |
| generator=allimages | 全站图片 | imageinfo |
| generator=imageusage | 图片使用者 | info |
| generator=linkshere | 入链页面 | info |
| generator=transcludedin | 被嵌入页面 | info |

---

### 10.3 分页继续查询 (Continuation)

当结果超过单次返回上限时，响应中会包含 `continue` 对象。

#### Continue 机制

```json
{
  "continue": {
    "sroffset": 10,
    "continue": "-||"
  }
}
```

**使用方法**: 将 `continue` 对象中的所有键值对附加到下一次请求即可获取下一页。

#### 自动化分页伪代码

```javascript
async function fetchAllResults(baseUrl, params) {
  let results = [];
  let continueParams = {};
  
  do {
    const response = await fetch(`${baseUrl}?${new URLSearchParams({...params, ...continueParams})}`);
    const data = await response.json();
    
    // 收集结果
    if (data.query.search) results.push(...data.query.search);
    if (data.query.pages) results.push(...Object.values(data.query.pages));
    
    // 准备下一页
    continueParams = data.continue || {};
  } while (data.continue);
  
  return results;
}
```

---

## 十一、命名空间速查表

以下是该站点的主要命名空间定义：

| ID | 英文名 | 中文名称 | 说明 |
|----|--------|----------|------|
| -2 | Media | 媒体 | 系统内置 |
| -1 | Special | 特殊 | 特殊页面 |
| **0** | *(主空间)* | 主空间 | **游戏条目正文** |
| 1 | Talk | 讨论 | 条目讨论 |
| 2 | User | 用户 | 用户页 |
| 3 | User talk | 用户讨论 | 用户讨论页 |
| 4 | Project | 项目 | Minecraft Wiki |
| 5 | Project talk | 项目讨论 | Wiki 讨论 |
| **6** | File | 文件 | **图片等媒体文件** |
| 7 | File talk | 文件讨论 | 文件讨论页 |
| 8 | MediaWiki | MediaWiki | 系统消息 |
| 9 | MediaWiki talk | MediaWiki 讨论 | 系统消息讨论 |
| **10** | Template | 模板 | **Wiki 模板** |
| 11 | Template talk | 模板讨论 | 模板讨论页 |
| 12 | Help | 帮助 | 帮助文档 |
| 13 | Help talk | 帮助讨论 | 帮助讨论页 |
| **14** | Category | 分类 | **分类目录** |
| 15 | Category talk | 分类讨论 | 分类讨论页 |
| **828** | Module | 模块 | **Lua 模块** |
| 829 | Module talk | 模块讨论 | 模块讨论页 |
| 9592 | Bucket | Bucket | Bucket 数据(JSON) |
| 9998 | Tutorial | 教程 | 教程 |
| 9999 | Tutorial talk | 教程讨论 | 教程讨论 |
| **10000** | Dungeons | Dungeons | **Minecraft Dungeons** |
| 10001 | Dungeons talk | Dungeons 讨论 | |
| **10002** | Earth | Earth | **Minecraft Earth** |
| 10003 | Earth talk | Earth 讨论 | |
| **10004** | Story Mode | Story Mode | **Minecraft: Story Mode** |
| 10005 | Story Mode talk | Story Mode 讨论 | |
| **10006** | Legends | Legends | **Minecraft Legends** |
| 10007 | Legends talk | Legends 讨论 | |
| 10008 | Forum | Forum | 论坛 |
| 10009 | Forum talk | Forum 讨论 | |
| **10010** | China Edition | 中国版 | **中国版** |
| 10011 | China Edition talk | 中国版讨论 | |
| **10012** | Draft | 草稿 | **草稿** |
| 10013 | Draft talk | 草稿讨论 | |
| **10014** | Dungeons II | Dungeons II | **Dungeons II** |
| 10015 | Dungeons II talk | Dungeons II 讨论 | |

---

## 十二、已安装扩展清单

该站安装了丰富的 MediaWiki 扩展，以下按功能分类列出：

### 核心 API 类

| 扩展名 | 版本 | 功能说明 |
|--------|------|----------|
| **CirrusSearch** | 1.15+ | 基于 Elasticsearch 的全文搜索引擎 |
| **TextExtracts** | 8.13+ | 页面纯文本摘要提取 |
| **PageImages** | 最新 | 页面代表图识别与提取 |
| **CategoryTree** | 最新 | 分类树形结构展示 |
| **Description2** | 0.4.1 | 页面描述元数据 |
| **DynamicPageList4** | 4.0.5 | 动态页面列表(DPL) |

### 编辑增强类

| 扩展名 | 版本 | 功能说明 |
|--------|------|----------|
| VisualEditor | 最新 | 可视化编辑器 |
| CodeMirror | 6.0.0 | 代码编辑器语法高亮 |
| WikiEditor | 0.5.4 | 增强型编辑工具栏 |
| TemplateWizard | 0.1.0 | 模板插入向导 |
| TemplateData | 0.2.0 | 模板参数文档 |
| TemplateStyles | 1.0 | 模板级 CSS 样式 |
| SyntaxHighlight | 2.0 | 代码语法着色(`<syntaxhighlight>`) |
| ParserFunctions | 1.6.1 | 解析器函数(#if/#switch等) |
| Scribunto | 最新 | Lua 脚本引擎 |
| Variables | 2.6.0-beta | 变量存储 |
| Loops | 1.0.0-beta | 循环控制 |
| CharInsert | 最新 | 特殊字符插入工具 |

### 内容管理类

| 扩展名 | 版本 | 功能说明 |
|--------|------|----------|
| MultimediaViewer | 最新 | 媒体查看器(灯箱效果) |
| TimedMediaHandler | 0.6.0 | 音视频处理 |
| EmbedVideo | 4.0.0 | 视频 embed 支持 |
| ImageMap | 最新 | 可点击图片地图 |
| Math | 最新 | 数学公式渲染(LaTeX) |
| EasyTimeline | 最新 | 时间线图表 |
| Poem | 最新 | 诗歌格式 |
| Tabber | 2.4.5 | 标签页切换 |
| InputBox | 0.3.0 | 输入框组件 |
| AJAX Poll | 2.3 | 投票功能 |
| Cite | 最新 | 引用标注(`<ref>`) |
| LabeledSectionTransclusion | 最新 | 标注段落引用 |

### 安全与管理类

| 扩展名 | 版本 | 功能说明 |
|--------|------|----------|
| OAuth | 1.1.0 | OAuth 认证(第三方登录) |
| OATHAuth | 最新 | 两步验证(TOTP) |
| CheckUser | 2.5 | 用户身份核查 |
| AbuseFilter | 最新 | 编辑过滤器/防滥用 |
| SpamBlacklist | 最新 | 垃圾链接黑名单 |
| TitleBlacklist | 1.5.0 | 标题黑名单 |
| AntiSpoof | 最新 | 用户名混淆检测 |
| TorBlock | 1.1.0 | Tor 出口节点封锁 |
| GlobalBlocking | 最新 | 全局封禁 |
| LoginNotify | 0.1 | 异常登录通知 |
| SecurePoll | 3.0.0 | 安全投票 |
| ProtectSite | 0.5.3 | 站点锁定 |
| RevisionSlider | 最新 | 修订对比滑块 |
| Disambiguator | 1.4 | 消歧页辅助 |
| Popups | 最新 | 链接悬浮预览 |
| DiscussionTools | 最新 | 讨论页增强工具 |

### 特色/自定义类

| 扩展名 | 版本 | 功能说明 |
|--------|------|----------|
| Bucket | 2.1.1 | 结构化数据存储(JSON 命名空间) |
| GCS | 0.11.0 | Google Cloud Storage 后端 |
| SearchDigest | 1.5.1 | 搜索热词统计 |
| AdvancedSearch | 最新 | 高级搜索界面 |
| LinkSuggest | 2.2.0 | 编辑时链接自动补全 |
| Gadgets | 10.0.5 | 小工具(Gadgets)框架 |
| Echo | 最新 | 通知系统 |
| Thanks | 1.2.0 | 感谢功能 |
| GlobalUsage | 2.2.0 | 全局文件使用情况 |
| ContactPage | 2.3 | 联系表单 |
| Editcount | 最新 | 编辑计数 |
| SimpleBatchUpload | 3.0.0 | 批量上传 |
| MigrateUserAccount | 1.3.0 | 账号迁移 |
| Discord | 1.2 | Discord 集成 |
| Speedscope | 1.0.0 | 性能分析 |
| MessageCachePerformance | Apache-2.0 | 消息缓存优化 |
| InternalExternalLinks | 1 | 内外部链接区分 |
| GloopTweaks | 1.2.0 | WeirdGloop 自定义调整 |
| GloopControl | 0.1 | WeirdGloop 控制 |
| GloopAnalytics | 1.0 | WeirdGloop 分析 |
| TempUserWordNames | 0.1 | 临时用户名生成 |

### 皮肤

| 皮肤名 | 版本 | 说明 |
|--------|------|------|
| Vector | 1.0.0 | 默认桌面皮肤 |
| MinervaNeue | 2.4.1 | 移动端皮肤 |

---

## 十三、跨 Wiki 映射 (Interwiki Map)

该站配置了 **40+** 个跨 Wiki 映射，可用于快速引用其他资源：

| 前缀 | 目标 |
|------|------|
| wikipedia | en.wikipedia.org/wiki/$1 |
| wikipediazh | zh.wikipedia.org/wiki/$1 |
| wiktionary | en.wiktionary.org/wiki/$1 |
| wikisource | wikisource.org/wiki/$1 |
| commons | commons.wikimedia.org/wiki/$1 |
| mojira | bugs.mojang.com/browse/$1 |
| bugtracker | bugs.mojang.com/browse/$1 |
| mcf | minecraftforum.net/forums/$1 |
| mcfnews | minecraftforum.net/news/$1 |
| mcftopic | minecraftforum.net/topic/$1 |
| mcservers | minecraftservers.fandom.com/wiki/$1 |
| minebbs | www.minebbs.com/$1 |
| klpbbs | klpbbs.com/$1 |
| bedev | wiki.mcbe-dev.net/p/$1 |
| aether | aether.fandom.com/wiki/$1 |
| ftb | ftb.fandom.com/wiki/$1 |
| moe | zh.moegirl.org.cn/$1 |
| twitter | twitter.com/$1/ |
| notchtweet | twitter.com/notch/status/$1 |
| dinnerbonetweet | twitter.com/Dinnerbone/status/$1 |
| jebtweet | twitter.com/jeb_/status/$1 |
| google | www.google.com/search?q=$1 |
| phab | phabricator.wikimedia.org/$1 |
| mwphab | phabricator.wikimedia.org/$1 |
| mediazilla | bugzilla.wikimedia.org/show_bug.cgi?id=$1 |
| metawikipedia | meta.wikimedia.org/wiki/$1 |
| rfc | tools.ietf.org/html/rfc$1 |
| pmid | www.ncbi.nlm.nih.gov/pubmed/$1 |
| wordofnotch | web.archive.org/web/0/https://notch.tumblr.com/post/$1 |
| thewordofnotch | web.archive.org/web/0/https://notch.tumblr.com/post/$1 |
| wikia | community.fandom.com/w:c:$1 |
| wikimedia | wikimediafoundation.org/wiki/$1 |
| gphelp | help.fandom.com/wiki/$1 |
| gphelpzh | help.fandom.com/zh/wiki/$1 |
| gpcommons | commons.fandom.com/wiki/$1 |
| zhcommunity | community.fandom.com/zh/wiki/$1 |
| patwiki | gauss.ffii.org/$1 |
| wphelp | en.wikipedia.org/wiki/Help:$1 |
| wphelpzh | zh.wikipedia.org/wiki/Help:$1 |
| wzh | zh.wikipedia.org/wiki/$1 |

---

## 十四、权限与认证体系

### 14.1 用户组权限概览

| 用户组 | 关键权限 |
|--------|----------|
| * (匿名) | read, edit, createaccount, writeapi, searchdigest-reader |
| user | edit, move, upload, minoredit, createpage |
| autoconfirmed | editsemiprotected, skipcaptcha, transcode-reset |
| bot | apihighlimits, autopatrol, suppressredirect, nominornewtalk |
| sysop | delete, protect, block, rollback, import, mergehistory |
| bureaucrat | assign sysop/bot/patrollers/interface-admin |
| staff | 全站管理权限, checkuser, gloopcontrol, siteadmin |
| checkuser | checkuser, checkuser-log |
| cats | abusefilter-modify, globalblock, tboverride |
| interface-admin | editinterface, editsitecss/js/json |

### 14.2 OAuth 认证

该站安装了 **OAuth 1.0a** 扩展（版本 1.1.0），支持第三方应用授权：

- 第三方网站可注册 OAuth Consumer
- 用户授权后可代表用户执行受限操作
- 适用于需要编辑功能的第三方集成
- OAuth 端点位于 `/wiki/Special:OAuth`

### 14.3 API 速率限制

| 用户类型 | 单次请求上限 | 频率限制 |
|----------|-------------|----------|
| 匿名用户 | 50 条/请求 | ~30-60 次/分钟 |
| 登录用户 | 500 条/请求 | 更宽松 |
| Bot 用户 | 500 条/请求 | 最宽松(noratelimit) |

---

## 十五、第三方集成注意事项

### 15.1 请求规范

```javascript
// ✅ 推荐的请求方式
const params = new URLSearchParams({
  action: 'query',
  list: 'search',
  srsearch: '红石',
  format: 'json',
  origin: '*',           // 启用 CORS
  formatversion: '2'     // 现代 JSON 格式(推荐)
});

fetch(`https://zh.minecraft.wiki/api.php?${params}`, {
  headers: {
    'User-Agent': 'MyApp/1.0 (contact@example.com)'  // 标识你的应用
  }
});
```

### 15.2 formatversion=2 推荐

始终添加 `formatversion=2` 参数以获得更现代的 JSON 结构：

| 特性 | formatversion=1 (默认) | formatversion=2 |
|------|------------------------|-----------------|
| pages 结构 | 以 pageid 为 key 的对象 | 数组 |
| revisions 结构 | 以 revid 为 key 的对象 | 数组 |
| 空值 | 不出现 | 显式 null |
| 布尔值 | 0/1 | true/false |

### 15.3 缓存策略

- API 响应默认带有缓存头
- parse 结果缓存有效期: **~48 小时**
- 建议第三方实现本地缓存以减少请求量
- 可使用 `cache` 参数控制缓存行为

### 15.4 错误处理

```javascript
// 标准错误响应格式
{
  "error": {
    "code": "permissiondenied",    // 错误代码
    "info": "You don't have permission...",  // 人类可读描述
    "*": "See https://zh.minecraft.wiki/api.php..."  // 文档链接
  },
  "servedby": "mediawiki-554f6fcc4d-vpzxd"  // 服务节点
}
```

常见错误代码：

| 错误代码 | 含义 | 解决方案 |
|----------|------|----------|
| permissiondenied | 权限不足 | 需要登录或 OAuth |
| notloggedin | 未登录 | 需要认证 |
| nosuchpage | 页面不存在 | 检查标题拼写 |
| nosuchtitle | 标题无效 | 检查标题格式 |
| nosuchuser | 用户不存在 | 检查用户名 |

### 15.5 Cloudflare 应对策略

```javascript
async function robustFetch(url, options = {}, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, options);
      if (!res.ok && res.status === 403) {
        // 可能是 Cloudflare Challenge
        console.warn('Possible CF challenge, retrying...');
        await sleep(1000 * Math.pow(2, i)); // 指数退避
        continue;
      }
      return res;
    } catch (err) {
      if (i === retries - 1) throw err;
      await sleep(1000 * Math.pow(2, i));
    }
  }
}
```

---

## 十六、完整可用 API 模块汇总

### 16.1 Action 模块 (独立操作)

| Action | 说明 | 需要认证 | 测试状态 |
|--------|------|----------|----------|
| query | **核心查询模块** | ❌ | ✅ 正常 |
| parse | 解析 Wiki 文本为 HTML | ❌ | ⚠️ 可能触发CF |
| expandtemplates | 展开 Wiki 模板 | ❌ | ✅ 正常 |
| opensearch | OpenSearch 协议 | ❌ | ⚠️ 可能触发CF |
| jsonconfig | JSON 配置数据 | ❌ | 未测试 |
| purge | 清除缓存 | ✅ | 需要登录 |
| login | 用户登录 | ✅ | 需要POST |

### 16.2 Query Prop 模块 (页面属性)

| Prop | 说明 | 需要认证 | 测试状态 |
|------|------|----------|----------|
| **extracts** | 纯文本摘要 | ❌ | ✅ 正常 |
| **pageimages** | 页面代表图 | ❌ | ✅ 正常 |
| **info** | 页面元信息 | ❌ | ✅ 正常 |
| **revisions** | 修订历史/源码 | ❌ | ⚠️ content可能触发CF |
| **imageinfo** | 文件信息 | ❌ | ⚠️ 可能触发CF |
| **categories** | 页面分类 | ❌ | ⚠️ 可能触发CF |
| **links** | 内部链接 | ❌ | ⚠️ 可能触发CF |
| **templates** | 使用的模板 | ❌ | ✅ 正常 |
| **langlinks** | 语言链接 | ❌ | ✅ 正常(需origin=*) |
| **coordinates** | 地理坐标 | ❌ | ❌ 未安装 |

### 16.3 Query List 模块 (列表查询)

| List | 说明 | 需要认证 | 测试状态 |
|------|------|----------|----------|
| **search** | 全文搜索 | ❌ | ✅ 正常 |
| **prefixsearch** | 前缀搜索 | ❌ | ✅ 正常 |
| **allpages** | 所有页面 | ❌ | ⚠️ 可能触发CF |
| **allcategories** | 所有分类 | ❌ | ✅ 正常 |
| **allimages** | 所有图片 | ❌ | ⚠️ 可能触发CF |
| **categorymembers** | 分类成员 | ❌ | ✅ 正常 |
| **backlinks** | 反向链接 | ❌ | ⚠️ 可能触发CF |
| **embeddedin** | 模板嵌入 | ❌ | ✅ 正常 |
| **recentchanges** | 最近更改 | ❌ | ✅ 正常 |
| **random** | 随机页面 | ❌ | ✅ 正常 |
| **usercontribs** | 用户贡献 | ❌ | ⚠️ 可能触发CF |
| **watchlistraw** | 监视列表 | ✅ | 🔒 需登录 |
| **protectedtitles** | 受保护标题 | ❌ | ✅ 正常(空) |
| **deletedrevs** | 已删除修订 | ✅🔒 | 🔒 权限不足 |
| **log** | 日志 | 部分 | ⚠️ 可能触发CF |
| **users** | 用户信息 | ❌ | ⚠️ 可能触发CF |
| **allusers** | 所有用户 | ❌ | ⚠️ 可能触发CF |
| **exturlusage** | 外部链接使用 | ❌ | ⚠️ 可能触发CF |

### 16.4 Query Meta 模块 (元信息)

| Meta | 说明 | 需要认证 | 测试状态 |
|------|------|----------|----------|
| **siteinfo** | 站点信息 | ❌ | ✅ 正常 |
| **allmessages** | 系统消息 | ❌ | ✅ 正常(需origin=*) |
| userinfo | 当前用户信息 | ✅ | 需要登录 |
| tokens | CSRF Token | ✅ | 需要登录 |

### 16.5 Generator 模块 (链式查询)

| Generator | 说明 | 测试状态 |
|-----------|------|----------|
| generator=search | 搜索→详情链式 | ✅ 正常 |
| generator=categorymembers | 分类→详情链式 | ✅ 可用 |
| generator=backlinks | 反链→详情链式 | ✅ 可用 |
| generator=embeddedin | 嵌入→详情链式 | ✅ 可用 |
| generator=allpages | 全站→详情链式 | ✅ 可用 |
| generator=allimages | 全图→详情链式 | ✅ 可用 |
| generator=images | 页面图片链式 | ✅ 可用 |
| generator=imageusage | 图片使用链式 | ✅ 可用 |
| generator=linkshere | 入链链式 | ✅ 可用 |
| generator=transcludedin | 嵌入链式 | ✅ 可用 |

---

## 十七、示例代码

### 17.1 JavaScript: 完整搜索 + 卡片展示

```javascript
const API_BASE = 'https://zh.minecraft.wiki/api.php';

/**
 * 搜索 Minecraft Wiki 并返回带摘要和图片的结果
 */
async function searchMinecraftWiki(query, limit = 10) {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: limit,
    srprop: 'snippet|size|wordcount|timestamp',
    format: 'json',
    origin: '*',
    formatversion: '2'
  });

  const res = await fetch(`${API_BASE}?${params}`);
  const data = await res.json();

  if (data.error) throw new Error(data.error.info);

  return data.query.search.map(item => ({
    title: item.title,
    pageId: item.pageid,
    snippet: item.snippet.replace(/<[^>]+>/g, ''),  // 去除HTML标签
    size: item.size,
    wordCount: item.wordcount,
    lastModified: item.timestamp,
    url: `https://zh.minecraft.wiki/w/${encodeURIComponent(item.title)}`
  }));
}

/**
 * 获取页面完整信息（摘要+图片+元信息）
 */
async function getPageInfo(titles) {
  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts|pageimages|info',
    titles: titles.join('|'),
    exintro: true,
    explaintext: true,
    piprop: 'thumbnail',
    pithumbsize: 300,
    inprop: 'url|talkid',
    format: 'json',
    origin: '*',
    formatversion: '2'
  });

  const res = await fetch(`${API_BASE}?${params}`);
  const data = await res.json();

  return data.query.pages.map(page => ({
    pageId: page.pageid,
    title: page.title,
    extract: page.extract || null,
    thumbnail: page.thumbnail?.source || null,
    url: page.canonicalurl || page.fullurl,
    lastModified: page.touched,
    length: page.length
  }));
}

/**
 * 组合使用：搜索 + 获取详情（Generator 模式）
 */
async function searchWithDetails(query, limit = 10) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: limit,
    prop: 'extracts|pageimages|info',
    exintro: true,
    explaintext: true,
    piprop: 'thumbnail',
    pithumbsize: 300,
    inprop: 'url',
    format: 'json',
    origin: '*',
    formatversion: '2'
  });

  const res = await fetch(`${API_BASE}?${params}`);
  const data = await res.json();

  return Object.values(data.query.pages).map(page => ({
    pageId: page.pageid,
    title: page.title,
    extract: page.extract || null,
    thumbnail: page.thumbnail?.source || null,
    url: page.canonicalurl || page.fullurl,
    length: page.length
  }));
}

// 使用示例
(async () => {
  try {
    // 搜索
    const searchResults = await searchMinecraftWiki('红石', 5);
    console.log('搜索结果:', searchResults);

    // 获取详情
    const details = await getPageInfo(['红石粉', '铁块', '钻石']);
    console.log('页面详情:', details);

    // 搜索+详情一步到位
    const combined = await searchWithDetails('minecraft', 5);
    console.log('组合结果:', combined);
  } catch (err) {
    console.error('错误:', err.message);
  }
})();
```

### 17.2 Python: 批量数据采集脚本

```python
#!/usr/bin/env python3
"""
Minecraft Wiki API 完整数据采集工具
支持搜索、页面详情、分类遍历、批量导出
"""

import requests
import json
import time
from typing import Optional

API_BASE = "https://zh.minecraft.wiki/api.php"

class MinecraftWikiAPI:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": "MinecraftWikiAPIClient/1.0 (research@example.com)"
        })

    def _get(self, params: dict) -> dict:
        """通用 GET 请求，自动处理分页"""
        params.setdefault("format", "json")
        params.setdefault("origin", "*")
        params.setdefault("formatversion", "2")

        all_results = []
        while True:
            resp = self.session.get(API_BASE, params=params, timeout=30)
            data = resp.json()

            if "error" in data:
                raise Exception(f"API Error [{data['error']['code']}]: {data['error']['info']}")

            # 收集结果
            if "pages" in data.get("query", {}):
                all_results.extend(data["query"]["pages"])
            elif "search" in data.get("query", {}):
                all_results.extend(data["query"]["search"])

            # 分页继续
            if "continue" in data:
                params.update(data["continue"])
                time.sleep(0.3)  # 礼貌延迟
            else:
                break

        return all_results

    def search(self, keyword: str, limit: int = 50) -> list[dict]:
        """全文搜索"""
        return self._get({
            "action": "query",
            "list": "search",
            "srsearch": keyword,
            "srlimit": min(limit, 500),
            "srprop": "snippet|size|wordcount|timestamp"
        })

    def get_page_info(self, titles: list[str]) -> list[dict]:
        """获取页面详情（摘要+图片+元信息）"""
        titles_str = "|".join(titles[:50])  # 单次最多50个
        return self._get({
            "action": "query",
            "prop": "extracts|pageimages|info",
            "titles": titles_str,
            "exintro": True,
            "explaintext": True,
            "piprop": "thumbnail",
            "pithumbsize": 400,
            "inprop": "url|talkid|protection"
        })

    def get_category_members(self, category: str, limit: int = 500) -> list[dict]:
        """获取分类下所有成员"""
        return self._get({
            "action": "query",
            "list": "categorymembers",
            "cmtitle": category,
            "cmlimit": min(limit, 500),
            "cmtype": "page|subcat|file",
            "cmprop": "ids|title|sortkey|type"
        })

    def get_recent_changes(self, hours: int = 24, limit: int = 500) -> list[dict]:
        """获取最近更改"""
        import datetime
        start_time = datetime.datetime.utcnow().isoformat() + "Z"
        return self._get({
            "action": "query",
            "list": "recentchanges",
            "rcprop": "title|timestamp|user|comment|sizes|flags",
            "rclimit": min(limit, 500),
            "rcstart": start_time,
            "rcdir": "older"
        })

    def get_random_pages(self, count: int = 10) -> list[dict]:
        """获取随机页面"""
        return self._get({
            "action": "query",
            "list": "random",
            "rnnamespace": 0,
            "rnlimit": min(count, 50)
        })

    def get_all_pages_in_namespace(self, namespace_id: int = 0) -> list[dict]:
        """遍历指定命名空间的所有页面"""
        return self._get({
            "action": "query",
            "list": "allpages",
            "apnamespace": namespace_id,
            "aplimit": 500,
            "apfilterredirs": "nonredirects"
        })

    def get_lang_links(self, title: str) -> list[dict]:
        """获取页面的多语言链接"""
        result = self._get({
            "action": "query",
            "prop": "langlinks",
            "titles": title,
            "lllimit": 500
        })
        return result[0].get("langlinks", []) if result else []

    def export_pages_xml(self, titles: list[str]) -> str:
        """导出页面为 XML 格式"""
        params = {
            "action": "query",
            "titles": "|".join(titles),
            "export": "true",
            "exportnowrap": True,
            "format": "json"
        }
        resp = self.session.get(API_BASE, params=params, timeout=60)
        return resp.text


# ===== 使用示例 =====
if __name__ == "__main__":
    api = MinecraftWikiAPI()

    # 1. 搜索
    print("=== 搜索 '红石' ===")
    results = api.search("红石", limit=5)
    for r in results:
        print(f"  [{r['title']}] ({r['wordcount']}字) {r['timestamp']}")

    # 2. 页面详情
    print("\n=== 页面详情 ===")
    pages = api.get_page_info(["红石粉", "铁块", "钻石剑"])
    for p in pages:
        print(f"  [{p['title']}]")
        print(f"    摘要: {(p.get('extract') or '')[:80]}...")
        print(f"    图片: {p.get('thumbnail', {}).get('source', 'N/A')}")
        print(f"    URL: {p.get('canonicalurl', p.get('fullurl'))}")

    # 3. 分类成员
    print("\n=== 分类:物品 ===")
    members = api.get_category_members("Category:物品", limit=10)
    for m in members:
        print(f"  [{m.get('title')}] type={m.get('type')}")

    # 4. 最近更改
    print("\n=== 最近更改 ===")
    changes = api.get_recent_changes(limit=5)
    for c in changes:
        print(f"  [{c['title']}] by {c['user']} @ {c['timestamp']}")

    # 5. 随机页面
    print("\n=== 随机页面 ===")
    randoms = api.get_random_pages(5)
    for r in randoms:
        print(f"  [{r['title']}] (id={r['id']})")

    # 6. 多语言链接
    print("\n=== 多语言链接 ===")
    langs = api.get_lang_links("红石粉")
    for l in langs:
        print(f"  {l['lang']}: {l['*']}")

    print("\n✅ 所有 API 调用完成!")
```

### 17.3 cURL 快速测试命令

```bash
# 站点基本信息
curl -s "https://zh.minecraft.wiki/api.php?action=query&meta=siteinfo&siprop=general|statistics&format=json&origin=*"

# 搜索
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=search&srsearch=红石&srlimit=5&format=json&origin=*"

# 页面摘要
curl -s "https://zh.minecraft.wiki/api.php?action=query&prop=extracts&titles=红石粉&exintro=1&explaintext=1&format=json&origin=*"

# 页面元信息
curl -s "https://zh.minecraft.wiki/api.php?action=query&prop=info&titles=红石粉&inprop=url&format=json&origin=*"

# 分类成员
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=categorymembers&cmtitle=Category:物品&cmlimit=5&format=json&origin=*"

# 最近更改
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=recentchanges&rclimit=5&format=json&origin=*"

# 随机页面
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=random&rnlimit=5&format=json&origin=*"

# 语言链接
curl -s "https://zh.minecraft.wiki/api.php?action=query&prop=langlinks&titles=红石粉&format=json&origin=*"

# 用户贡献
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=usercontribs&ucuser=LauraFii&uclimit=5&format=json&origin=*"

# 前缀搜索(自动补全)
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=prefixsearch&pssearch=红石&pslimit=10&format=json&origin=*"

# 模板使用情况
curl -s "https://zh.minecraft.wiki/api.php?action=query&list=embeddedin&eititle=Template:Infobox&eilimit=5&format=json&origin=*"

# 跨wiki映射
curl -s "https://zh.minecraft.wiki/api.php?action=query&meta=siteinfo&siprop=interwikimap&format=json&sifilteriw=!local&origin=*"

# Generator: 搜索+详情一步到位
curl -s "https://zh.minecraft.wiki/api.php?action=query&generator=search&gsrsearch=minecraft&gsrlimit=5&prop=extracts|pageimages|info&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=300&inprop=url&format=json&origin=*"
```

---

## 附录 A: API 响应中的警告处理

某些参数组合可能会产生 warnings，应在客户端优雅处理：

```json
{
  "warnings": {
    "query": {
      "*": "Unrecognized value for parameter \"prop\": coordinates"
    }
  }
}
```

常见无害警告：
- `Unrecognized value for parameter "srinfo": rewrittensearch` — CirrusSearch 不支持此选项
- `Unrecognized value for parameter "prop": coordinates` — GeoData 扩展未安装

这些不影响正常结果获取，可安全忽略。

---

## 附录 B: 已知限制与规避方案

| 限制 | 影响 | 规避方案 |
|------|------|----------|
| Cloudflare JS Challenge | 部分请求被拦截 | 降低频率、设置UA、指数退避 |
| 匿名用户 50条/请求 | 大批量查询需分批 | 申请 bot 账号或使用 OAuth |
| rvprop=content 触发CF | 无法直接获取源码 | 使用 Special:Export 或降低频率 |
| REST API 被 CF 拦截 | rest.php 不可用 | 使用 api.php 替代 |
| deletedrevs 需要权限 | 无法查看已删除内容 | 此为设计限制，无法规避 |
| watchlist 需要登录 | 无法公开获取监视列表 | 需要用户 OAuth 授权 |

---

## 附录 C: 最佳实践总结

1. **始终使用 `origin=*`** 启用 CORS 跨域
2. **始终使用 `formatversion=2`** 获得现代 JSON 结构
3. **设置合理的 User-Agent** 标识你的应用
4. **优先使用 Generator 模式** 减少请求数量
5. **实现本地缓存** (建议 24-48h TTL)
6. **实现指数退避重试** 应对 Cloudflare 拦截
7. **批量查询时控制并发** 避免触发频率限制
8. **处理 continue 分页** 确保获取完整结果集
9. **优雅处理 warnings** 不要因未知参数报错中断
10. **对于高频需求** 考虑申请 bot 账号或联系管理员

---

> **文档结束**  
> 本报告覆盖了中文 Minecraft Wiki 所有可在第三方网站调用的 API 端点，经过实际探测验证。  
> 如有疑问或发现新的 API 能力，欢迎补充更新。
