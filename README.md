# SchedU JS 脚本仓库

SchedU 教务导入「JS 脚本解析」模式的官方脚本仓库。

客户端默认从本仓库拉取脚本列表。用户可以在 App 内选择适配自己学校的脚本，登录教务系统并打开课表页面后，脚本会在当前网页中执行，将课程数据导入 SchedU。

- 客户端默认仓库地址：`https://github.com/gnahz77/schedu-js`
- 脚本列表：[SCRIPTS.md](SCRIPTS.md)
- 脚本编写规范：[docs/script-spec.md](docs/script-spec.md)
- 仓库格式说明：[docs/repository-format.md](docs/repository-format.md)
- 参与贡献：[CONTRIBUTING.md](CONTRIBUTING.md)

## 仓库结构

```text
schedu-js/
├── index.json                     # 客户端读取的脚本索引（自动生成）
├── SCRIPTS.md                     # 脚本列表（自动生成）
├── scripts/
│   └── <脚本ID>/
│       ├── metadata.json          # 脚本元数据
│       ├── script.js              # 脚本本体
│       └── README.md              # 可选：适配说明
├── examples/
│   ├── template.js                # 脚本模板
│   └── template.metadata.json     # 元数据模板
├── docs/
│   ├── script-spec.md             # 脚本 API 与返回格式
│   └── repository-format.md       # 索引与路径解析规则
├── tools/
│   ├── build-index.js             # 生成 index.json / SCRIPTS.md
│   └── validate.js                # 校验元数据、脚本语法与索引一致性
└── .github/workflows/validate.yml # PR 自动校验
```

## 客户端如何获取脚本

1. 客户端请求仓库根目录的 `index.json`。
2. `index.json` 中的每个脚本包含 `id`、名称、学校、作者、版本、入口函数和脚本相对路径。
3. 客户端根据元数据下载 `scripts/<id>/script.js`，在教务系统网页中执行入口函数并读取返回的课程数组。

GitHub 地址会被自动转换为 `raw.githubusercontent.com` 地址，并附带 `jsDelivr` 镜像作为备用，以提高国内网络可用性。客户端也支持用户填写自定义仓库地址或直接填写脚本 URL。

## 贡献脚本

1. Fork 本仓库。
2. 在 `scripts/` 下新建目录，目录名使用小写字母、数字和短横线，例如 `example-university`。
3. 编写 `metadata.json` 和 `script.js`，可参考 [examples/template.js](examples/template.js)。
4. 在真实教务系统页面上测试脚本。
5. 运行：

   ```bash
   npm run validate:fix
   npm run validate
   npm test
   ```

6. 提交 Pull Request。

详细步骤和审核标准见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 脚本安全说明

- 脚本运行在教务系统网页的上下文中，拥有与该网页相同的权限。
- 请只安装、使用来源可信的脚本。
- 脚本不应读取、存储或上传账号、密码、Cookie 等敏感信息。
- 脚本不应修改页面内容、发起与课程解析无关的网络请求或执行其他副作用操作。
- 本仓库中的脚本由社区贡献，SchedU 无法对所有脚本的行为做安全担保。

## 免责声明

本项目与任何学校、教务系统厂商均无隶属关系。脚本仅用于解析用户已登录后可访问的课表页面。请遵守所在学校的信息系统使用规定。

## License

[MIT](LICENSE)
