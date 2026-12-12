# 云盘图标功能使用说明

## 功能介绍

本系统已集成12种主流云盘平台的图标和智能识别功能，支持自动识别云盘链接并显示对应图标和提取码。

## 支持的云盘平台

| 平台名称 | 平台标识 | 识别域名 |
|---------|---------|---------|
| 奶牛快传 | niucow | niucow.com, cowtransfer.com |
| 阿里云盘 | aliyun | aliyundrive.com, aliyun.com |
| QQ闪传 | qqflash | flash.qq.com, share.qq.com, pan.qq.com |
| 腾讯其他 | tencent | tencent.com, qq.com, weixin.qq.com |
| 阿里其他 | ali | alipay.com, taobao.com, tmall.com |
| 字节跳动 | bytedance | douyin.com, toutiao.com, feishu.cn |
| GitHub | github | github.com, raw.githubusercontent.com |
| 123云盘 | yun123 | 123pan.com, 123pan.cn |
| 夸克网盘 | quark | quark.cn, pan.quark.cn |
| 百度网盘 | baidu | pan.baidu.com, yun.baidu.com |
| 蓝奏云 | lanzou | lanzou*.com, lanzou*.net |
| 其他网站 | other | 其他任意链接 |

## 使用方法

### 1. 在帖子中发布云盘链接

在发布或编辑帖子时，在帖子内容中输入云盘链接，格式如下：

```
https://niucow.com/s/123456 提取码:abc1
https://www.aliyundrive.com/s/abcdef 提取码:xyz2
https://pan.baidu.com/s/1abc2d 提取码:9999
```

### 2. 支持的提取码格式

系统支持以下多种提取码格式：

- `链接 提取码:xxxx` （英文冒号）
- `链接（提取码:xxxx）` （括号包围）
- `链接 提取码：xxxx` （中文冒号）

### 3. 自动识别和显示

系统会自动：
- 识别链接所属的云盘平台
- 显示对应的云盘图标
- 高亮显示提取码（黄色背景）
- 提供一键复制功能

### 4. 没有提取码的链接

如果没有提取码，链接仍然会显示对应的云盘图标，并提供"复制链接"按钮。

## 测试页面

访问 `/test-cloud-icons` 页面可以查看：

1. **所有云盘图标** - 展示所有12种云盘平台的图标
2. **链接识别测试** - 测试系统对不同云盘链接的识别能力
3. **使用说明** - 详细的功能介绍和使用方法

## 测试链接

以下链接可用于测试识别功能：

```
https://niucow.com/s/123456 提取码:abc1
https://www.aliyundrive.com/s/abcdef 提取码:xyz2
https://flash.qq.com/123 提取码:test3
https://pan.baidu.com/s/1abc2d 提取码:9999
https://www.quark.cn/s/12345 提取码:abcd
https://www.123pan.com/s/xxxxx 提取码:1234
https://lanzou123.com/abcdef 提取码:8888
https://github.com/user/repo 提取码:git1
https://www.lanzouz.com/123456 提取码:lanz
```

## 显示效果

在帖子详情页中，云盘链接会以卡片形式显示：

```
┌─────────────────────────────────┐
│ 🎨 平台名称        (图标显示) │
├─────────────────────────────────┤
│ https://example.com/s/xxxx      │
│                                │
│ ┌──────────────────────────┐  │
│ │ 提取码: xxxx        [复制]│  │
│ └──────────────────────────┘  │
└─────────────────────────────────┘
```

## 技术实现

- **组件**: `src/components/cloud-icons.tsx` (图标组件)
- **解析器**: `src/lib/cloud-link-parser.ts` (链接识别)
- **卡片**: `src/components/cloud-link-card.tsx` (显示组件)
- **测试页**: `src/app/test-cloud-icons/page.tsx` (功能测试)

## 注意事项

1. 提取码必须紧跟在链接后面
2. 提取码可以是字母、数字，长度不限
3. 如果链接无法识别，会显示"其他网站"图标
4. 点击链接会在新标签页打开
5. 复制功能会将链接和提取码一起复制

## 故障排除

如果云盘图标没有显示：

1. 检查链接格式是否正确
2. 确认链接域名在识别列表中
3. 查看浏览器控制台是否有错误信息
4. 尝试访问测试页面验证功能
