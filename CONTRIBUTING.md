# 贡献指南

感谢你为 SchedU 编写教务系统导入脚本。

## 适合提交的内容

- 适配某所学校教务系统的可运行脚本。
- 对已有脚本的兼容性修复或选择器更新。
- 文档、校验工具、示例的改进。

不适合提交的内容：

- 只包含示例数据、无法在真实页面运行的脚本。
- 需要用户手动修改代码才能使用的半成品。
- 读取、上传账号密码/Cookie/Token 的脚本。
- 混淆、压缩、动态远程加载的代码。
- 与课程解析无关的页面修改、自动点击或网络请求。

## 提交步骤

### 1. Fork 并克隆仓库

```bash
git clone https://github.com/<your-name>/schedu-js.git
cd schedu-js
```

### 2. 创建脚本目录

目录名使用小写字母、数字和短横线，建议格式：

```text
scripts/<学校简称>-<系统类型>
```

例如：

```text
scripts/example-university
scripts/example-university-new
scripts/example-tech-zhengfang
```

目录名必须与 `metadata.json` 的 `id` 一致，且全局唯一。

### 3. 编写 metadata.json

```json
{
  "id": "example-university",
  "name": "示例大学教务系统",
  "school": "示例大学",
  "description": "适配示例大学新版教务系统（2026）",
  "author": "your-github-name",
  "version": "1.0.0",
  "entry": "parseSchedule",
  "tags": ["正方教务", "本科"],
  "match": ["jw.example.edu.cn"],
  "updatedAt": "2026-12-13"
}
```

字段说明见 [docs/repository-format.md](docs/repository-format.md)。

### 4. 编写 script.js

以 [examples/template.js](examples/template.js) 为起点，入口函数默认是 `parseSchedule()`。

请务必阅读 [docs/script-spec.md](docs/script-spec.md)，重点包括：

- 必须是同步函数，不能返回 `Promise`。
- 返回课程数组或 `{ success, courses }` 对象。
- `weeks` / `sections` 必须是展开后的整数数组。
- `day` 使用 1（周一）到 7（周日）。
- 同一课程的不同星期、节次、地点需要拆分为多条记录。
- 只读取当前页面数据，不上传任何敏感信息。

### 5. 在真实页面测试

1. 在 SchedU 中进入「教务导入」。
2. 选择「JS脚本解析」。
3. 将仓库地址改为你的 fork（支持 `https://github.com/<your-name>/schedu-js`，或 `.../tree/<branch>`）。
4. 刷新脚本列表，选择你新增的脚本。
5. 登录教务系统并打开课表页面。
6. 点击「解析导入」，确认课程数量、课程名、教师、地点、周次、星期、节次均正确。
7. 检查是否有重复、遗漏或跨周次合并错误。

### 6. 生成索引并校验

需要 Node.js 18+（无需安装第三方依赖）：

```bash
npm run build-index
npm run validate
npm test
```

`build-index` 会：

- 扫描 `scripts/*/metadata.json`
- 生成 `index.json`
- 生成 `SCRIPTS.md`
- 自动补充 `path` 字段

`validate` 会检查：

- 元数据必填字段与类型
- `id` 与目录名一致
- `script.js` 是否存在
- 脚本语法是否合法
- 入口函数是否声明
- `index.json` / `SCRIPTS.md` 是否与元数据同步

`test` 会使用最小 DOM 模拟运行 `scripts/generic-table/script.js`，验证通用解析逻辑。

提交前请确保 `npm run validate` 和 `npm test` 均通过。

### 7. 提交 Pull Request

PR 标题建议：

```text
feat(script): add Example University schedule parser
```

PR 描述中请包含：

- 学校名称与教务系统名称/版本
- 测试日期
- 已测试的功能（登录后课表页、不同周次、单双周、多节连上、周末课程等）
- 已知问题或限制
- 是否需要用户切换桌面版网站

## 审核标准

维护者会重点检查：

- 脚本是否能在真实页面运行，而不是只返回示例数据。
- 是否遵守安全与隐私要求。
- 选择器是否尽量稳定，是否有必要的失败提示。
- 是否正确处理合并单元格、单双周、多节连上、多个课程条目。
- `metadata.json` 是否完整，`id` / 目录 / 索引是否一致。
- 是否包含不必要的依赖、远程代码或副作用行为。

## 已有脚本的更新

- 如果只是修复选择器或解析逻辑，提升 `version` 的 patch 版本，例如 `1.0.0` → `1.0.1`。
- 如果增加了对新版教务系统的支持且保持兼容，提升 minor 版本。
- 如果不再兼容旧版系统，提升 major 版本，并在 `README.md` 中说明。
- 更新 `updatedAt` 为实际修改日期。

## 通用脚本

`scripts/generic-table` 是一个启发式通用表格解析脚本，适合作为参考实现。它无法覆盖所有教务系统；如果你的学校页面结构不同，请复制并在 `scripts/` 下创建独立脚本，不要直接修改通用脚本导致其他学校失效。

## License

提交的脚本默认以本仓库的 MIT License 授权。
