# 自定义界面配置说明

## 功能介绍

自定义界面功能允许用户在发贴时输入JSON配置，创建一个完全独立的自定义页面。在帖子详情页会显示"查看自定义界面"按钮，点击后跳转到自定义界面页面。

## 使用步骤

1. **发贴时配置**
   - 在发贴界面的"自定义配置"输入框中输入JSON配置
   - 输入框会实时验证JSON格式

2. **查看自定义界面**
   - 发布帖子后，帖子详情页会显示"查看自定义界面"按钮
   - 点击按钮跳转到自定义界面页面

3. **编辑配置**
   - 点击帖子详情页的"编辑"按钮可以修改自定义配置

## JSON配置格式

### 基础结构

```json
{
  "title": "页面标题",
  "description": "页面描述",
  "theme": {
    "backgroundColor": "#f9fafb",
    "textColor": "#1f2937",
    "primaryColor": "#3b82f6"
  },
  "components": [
    // 组件列表
  ]
}
```

### 支持的组件类型

#### 1. 按钮组件 (button)

```json
{
  "type": "button",
  "id": "button-1",
  "data": {
    "text": "点击访问",
    "url": "https://example.com",
    "color": "#3b82f6",
    "size": "16px"
  }
}
```

**参数说明**:
- `text`: 按钮文本
- `url`: 跳转链接
- `color`: 按钮颜色（可选，默认使用主题色）
- `size`: 文字大小（可选，默认16px）

#### 2. 横幅组件 (banner)

```json
{
  "type": "banner",
  "id": "banner-1",
  "data": {
    "text": "欢迎访问我们的资源中心",
    "color": "#8b5cf6",
    "size": "18px"
  }
}
```

**参数说明**:
- `text`: 横幅文本
- `color`: 背景颜色（可选，默认使用主题色）
- `size`: 文字大小（可选，默认16px）

#### 3. 文本组件 (text)

```json
{
  "type": "text",
  "id": "text-1",
  "data": {
    "content": "这是一段文本内容，可以用来介绍资源或说明使用方法。",
    "size": "14px"
  }
}
```

**参数说明**:
- `content`: 文本内容
- `size`: 文字大小（可选，默认14px）

#### 4. 图片组件 (image)

```json
{
  "type": "image",
  "id": "image-1",
  "data": {
    "url": "https://example.com/image.jpg",
    "alt": "图片描述",
    "maxHeight": "400px"
  }
}
```

**参数说明**:
- `url`: 图片URL
- `alt`: 图片描述（可选）
- `maxHeight`: 最大高度（可选，默认400px）

#### 5. 链接组件 (link)

```json
{
  "type": "link",
  "id": "link-1",
  "data": {
    "text": "访问官网",
    "url": "https://example.com",
    "size": "14px"
  }
}
```

**参数说明**:
- `text`: 链接文本
- `url`: 链接地址
- `size`: 文字大小（可选，默认14px）

#### 6. 卡片组件 (card)

```json
{
  "type": "card",
  "id": "card-1",
  "data": {
    "title": "资源名称",
    "content": "资源描述内容，详细介绍资源的用途和特点。",
    "imageUrl": "https://example.com/image.jpg"
  }
}
```

**参数说明**:
- `title`: 卡片标题（可选）
- `content`: 卡片内容（可选）
- `imageUrl`: 卡片图片（可选）

#### 7. 列表组件 (list)

```json
{
  "type": "list",
  "id": "list-1",
  "data": {
    "size": "14px",
    "items": [
      {
        "title": "资源1",
        "description": "资源1的描述",
        "url": "https://example.com/resource1"
      },
      {
        "title": "资源2",
        "description": "资源2的描述",
        "url": "https://example.com/resource2"
      }
    ]
  }
}
```

**参数说明**:
- `size`: 文字大小（可选，默认14px）
- `items`: 列表项数组
  - `title`: 标题
  - `description`: 描述（可选）
  - `url`: 链接（可选）

## 完整示例

### 示例1：资源展示页

```json
{
  "title": "资源中心",
  "description": "这里汇集了各类优质资源，欢迎下载使用",
  "theme": {
    "backgroundColor": "#f3f4f6",
    "textColor": "#1f2937",
    "primaryColor": "#3b82f6"
  },
  "components": [
    {
      "type": "banner",
      "id": "banner-1",
      "data": {
        "text": "欢迎访问资源中心",
        "color": "#3b82f6",
        "size": "20px"
      }
    },
    {
      "type": "text",
      "id": "text-1",
      "data": {
        "content": "以下是我们精选的资源列表，点击即可访问"
      }
    },
    {
      "type": "list",
      "id": "list-1",
      "data": {
        "items": [
          {
            "title": "模组下载",
            "description": "最新发布的游戏模组",
            "url": "https://example.com/mods"
          },
          {
            "title": "工具软件",
            "description": "实用的辅助工具",
            "url": "https://example.com/tools"
          },
          {
            "title": "教程文档",
            "description": "详细的使用教程",
            "url": "https://example.com/docs"
          }
        ]
      }
    },
    {
      "type": "button",
      "id": "button-1",
      "data": {
        "text": "提交资源",
        "url": "https://example.com/submit",
        "color": "#10b981"
      }
    }
  ]
}
```

### 示例2：活动介绍页

```json
{
  "title": "新春活动",
  "description": "参与活动赢取丰厚奖品",
  "theme": {
    "backgroundColor": "#fef3c7",
    "textColor": "#78350f",
    "primaryColor": "#f59e0b"
  },
  "components": [
    {
      "type": "image",
      "id": "image-1",
      "data": {
        "url": "https://example.com/banner.jpg",
        "alt": "活动海报"
      }
    },
    {
      "type": "text",
      "id": "text-1",
      "data": {
        "content": "活动时间：2024年1月1日 - 1月31日\n活动规则：完成任务即可获得奖励"
      }
    },
    {
      "type": "button",
      "id": "button-1",
      "data": {
        "text": "立即参与",
        "url": "https://example.com/join",
        "color": "#ef4444"
      }
    }
  ]
}
```

### 示例3：简单按钮页

```json
{
  "title": "快捷访问",
  "theme": {
    "backgroundColor": "#ffffff",
    "primaryColor": "#6366f1"
  },
  "components": [
    {
      "type": "banner",
      "id": "banner-1",
      "data": {
        "text": "常用链接"
      }
    },
    {
      "type": "button",
      "id": "btn-1",
      "data": {
        "text": "访问官网",
        "url": "https://example.com"
      }
    },
    {
      "type": "button",
      "id": "btn-2",
      "data": {
        "text": "查看文档",
        "url": "https://example.com/docs",
        "color": "#10b981"
      }
    },
    {
      "type": "button",
      "id": "btn-3",
      "data": {
        "text": "联系我们",
        "url": "https://example.com/contact",
        "color": "#f59e0b"
      }
    }
  ]
}
```

## 注意事项

1. **JSON格式验证**
   - 输入框会实时验证JSON格式，确保语法正确
   - 必须使用双引号，不能使用单引号
   - 最后一个属性后不能有逗号

2. **组件ID唯一性**
   - 每个组件的`id`必须唯一
   - 建议使用`组件类型-序号`的格式（如：`button-1`, `text-1`）

3. **颜色格式**
   - 支持十六进制颜色（如：`#3b82f6`）
   - 支持CSS颜色名称（如：`blue`, `red`）

4. **链接安全**
   - 所有链接都会在新标签页打开
   - 确保使用`https://`协议

5. **响应式设计**
   - 自定义界面会自动适配不同屏幕尺寸
   - 图片组件会自动调整宽度

## 故障排查

### 问题：点击"查看自定义界面"按钮提示"配置不存在"
**原因**: 帖子的`custom_config`字段为空或格式错误
**解决**: 检查发贴时输入的JSON格式是否正确

### 问题：自定义界面显示不支持的组件类型
**原因**: JSON中使用了不支持的`type`值
**解决**: 检查组件类型是否为支持的类型之一（button、banner、text、image、link、card、list）

### 问题：JSON格式验证失败
**原因**: JSON语法错误
**解决**: 检查引号、逗号、括号等语法元素是否正确
