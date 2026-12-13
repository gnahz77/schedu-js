# 仓库格式与客户端读取规则

## 1. 索引文件

客户端默认读取仓库根目录的 `index.json`：

```json
{
  "schemaVersion": 1,
  "name": "SchedU JS 脚本仓库",
  "updatedAt": "2026-12-13",
  "scripts": [
    {
      "id": "example-university",
      "name": "示例大学教务系统",
      "school": "示例大学",
      "description": "适配示例大学新版教务系统",
      "author": "your-github-name",
      "version": "1.0.0",
      "entry": "parseSchedule",
      "path": "scripts/example-university/script.js",
      "homepage": "https://github.com/your-github-name/schedu-js",
      "tags": ["正方教务", "本科"],
      "match": ["jw.example.edu.cn"],
      "updatedAt": "2026-12-13"
    }
  ]
}
```

`schemaVersion` 当前为 `1`。客户端也兼容根节点直接为脚本数组的旧格式，但新仓库请使用对象格式。

## 2. 脚本条目字段

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 全局唯一标识，小写字母、数字、短横线，建议与目录名一致 |
| `name` | string | 是 | 展示名称 |
| `school` | string | 是 | 适配学校名称；通用脚本可填写「通用」 |
| `description` | string | 否 | 脚本说明 |
| `author` | string | 是 | 作者 GitHub 用户名或昵称 |
| `version` | string | 否 | 语义化版本，默认 `1.0.0` |
| `entry` | string | 否 | 入口函数名，默认 `parseSchedule` |
| `path` | string | 是 | 脚本相对仓库根目录的路径 |
| `url` | string | 否 | 脚本完整 URL，优先级高于 `path` |
| `homepage` | string | 否 | 脚本或项目主页 |
| `tags` | string[] | 否 | 标签 |
| `match` | string[] | 否 | 教务系统域名，用于客户端自动推荐脚本 |
| `minAppVersion` | string | 否 | 建议的最低客户端版本（仅展示） |
| `updatedAt` | string | 否 | 最后更新日期，建议 `YYYY-MM-DD` |

### 2.1 `match` 域名匹配规则

- `jw.example.edu.cn` 会匹配该域名及其子域名。
- `*.example.edu.cn` 会匹配任意子域名。
- 客户端会优先选择与当前教务系统 URL 域名匹配的脚本；没有匹配时选择列表中的第一个脚本。

## 3. 目录与元数据

每个脚本使用独立目录：

```text
scripts/
└── example-university/
    ├── metadata.json
    ├── script.js
    └── README.md
```

- 目录名必须与 `metadata.json` 中的 `id` 一致。
- `script.js` 的文件名固定。
- `README.md` 可选，用于记录适配的系统版本、已知问题、测试日期等。

`metadata.json` 示例：

```json
{
  "id": "example-university",
  "name": "示例大学教务系统",
  "school": "示例大学",
  "description": "适配示例大学新版教务系统",
  "author": "your-github-name",
  "version": "1.0.0",
  "entry": "parseSchedule",
  "tags": ["正方教务"],
  "match": ["jw.example.edu.cn"],
  "updatedAt": "2026-12-13"
}
```

`tools/build-index.js` 会根据 `metadata.json` 生成 `index.json`，并自动补充 `path` 字段。请勿手动编辑 `index.json` 和 `SCRIPTS.md`。

## 4. 客户端地址解析

### 4.1 默认仓库

客户端默认使用：

```text
https://github.com/gnahz77/schedu-js
```

### 4.2 GitHub 地址转换

客户端会将以下形式转换为可下载地址：

| 用户输入 | 客户端尝试的地址 |
| --- | --- |
| `https://github.com/owner/repo` | `https://raw.githubusercontent.com/owner/repo/main/index.json`、`master`、`HEAD`，以及 jsDelivr 镜像 |
| `https://github.com/owner/repo/tree/dev` | `https://raw.githubusercontent.com/owner/repo/dev/index.json` |
| `https://github.com/owner/repo/tree/dev/sub` | `https://raw.githubusercontent.com/owner/repo/dev/sub/index.json` |
| `owner/repo` | 按 GitHub 仓库处理 |
| `https://example.com/scripts/` | `https://example.com/scripts/index.json` |
| `https://example.com/scripts/index.json` | 直接使用该地址 |

### 4.3 脚本内容地址

脚本条目的 `path` 相对于仓库根目录（或 GitHub tree 地址中的子目录）。客户端会尝试：

```text
https://raw.githubusercontent.com/owner/repo/<branch>/<path>
https://cdn.jsdelivr.net/gh/owner/repo@<branch>/<path>
```

如果条目提供绝对 `url`，会优先使用该地址。

### 4.4 网络与镜像

- `raw.githubusercontent.com` 在部分网络环境下可能不可用，客户端会自动尝试 jsDelivr。
- 如果你的仓库使用自定义域名，请确保 `index.json` 和脚本文件可以直接以 `GET` 访问，且不需要登录。
- 请勿在仓库中使用需要鉴权的下载地址作为默认脚本来源。

## 5. 版本与兼容性

- `schemaVersion` 用于未来的格式升级。客户端遇到未知版本时仍会尽量按 `1` 解析。
- 新增可选字段不会破坏旧客户端。
- 删除或重命名字段、改变路径规则属于破坏性变更，需要提升 `schemaVersion` 并保留兼容逻辑。
- 脚本条目一旦发布，请不要随意修改 `id`；客户端会保存用户上次选择的 `id`。
