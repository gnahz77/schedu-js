#!/usr/bin/env node
/**
 * 扫描 scripts/<脚本ID>/metadata.json，生成 index.json 和 SCRIPTS.md。
 *
 * 用法：
 *   node tools/build-index.js          # 生成文件
 *   node tools/build-index.js --check  # 只检查是否与当前文件一致
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const INDEX_PATH = path.join(ROOT, "index.json");
const SCRIPTS_MD_PATH = path.join(ROOT, "SCRIPTS.md");

const INDEX_NAME = "SchedU JS 脚本仓库";
const SCHEMA_VERSION = 1;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const ENTRY_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function readJson(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  return JSON.parse(content);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function stringArray(value) {
  if (!Array.isArray(value)) return null;
  const result = value
    .filter((item) => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
  return result.length === value.length ? result : null;
}

function collectMetadata() {
  const errors = [];
  const entries = [];

  if (!fs.existsSync(SCRIPTS_DIR)) {
    errors.push("缺少 scripts/ 目录");
    return { entries, errors };
  }

  const dirs = fs
    .readdirSync(SCRIPTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort();

  for (const dir of dirs) {
    const dirPath = path.join(SCRIPTS_DIR, dir);
    const metadataPath = path.join(dirPath, "metadata.json");
    const scriptPath = path.join(dirPath, "script.js");

    if (!fs.existsSync(metadataPath)) {
      errors.push(`scripts/${dir}: 缺少 metadata.json`);
      continue;
    }
    if (!fs.existsSync(scriptPath)) {
      errors.push(`scripts/${dir}: 缺少 script.js`);
      continue;
    }

    let metadata;
    try {
      metadata = readJson(metadataPath);
    } catch (error) {
      errors.push(`scripts/${dir}/metadata.json: JSON 解析失败：${error.message}`);
      continue;
    }

    if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
      errors.push(`scripts/${dir}/metadata.json: 必须是对象`);
      continue;
    }

    const id = isNonEmptyString(metadata.id) ? metadata.id.trim() : "";
    if (!id) {
      errors.push(`scripts/${dir}: metadata.id 不能为空`);
      continue;
    }
    if (!ID_PATTERN.test(id)) {
      errors.push(
        `scripts/${dir}: metadata.id "${id}" 只能包含小写字母、数字和短横线，且不能以短横线开头`
      );
    }
    if (id !== dir) {
      errors.push(
        `scripts/${dir}: metadata.id "${id}" 必须与目录名 "${dir}" 一致`
      );
    }

    const name = isNonEmptyString(metadata.name) ? metadata.name.trim() : "";
    const school = isNonEmptyString(metadata.school)
      ? metadata.school.trim()
      : "";
    const author = isNonEmptyString(metadata.author)
      ? metadata.author.trim()
      : "";

    if (!name) errors.push(`scripts/${dir}: metadata.name 不能为空`);
    if (!school) errors.push(`scripts/${dir}: metadata.school 不能为空`);
    if (!author) errors.push(`scripts/${dir}: metadata.author 不能为空`);

    const entry = isNonEmptyString(metadata.entry)
      ? metadata.entry.trim()
      : "parseSchedule";
    if (!ENTRY_PATTERN.test(entry)) {
      errors.push(
        `scripts/${dir}: metadata.entry "${entry}" 不是合法的 JavaScript 标识符`
      );
    }

    const version = isNonEmptyString(metadata.version)
      ? metadata.version.trim()
      : "1.0.0";

    const description = isNonEmptyString(metadata.description)
      ? metadata.description.trim()
      : "";
    const homepage = isNonEmptyString(metadata.homepage)
      ? metadata.homepage.trim()
      : "";
    const url = isNonEmptyString(metadata.url) ? metadata.url.trim() : "";
    const minAppVersion = isNonEmptyString(metadata.minAppVersion)
      ? metadata.minAppVersion.trim()
      : "";
    const updatedAt = isNonEmptyString(metadata.updatedAt)
      ? metadata.updatedAt.trim()
      : "";

    const tags = stringArray(metadata.tags);
    if (metadata.tags !== undefined && tags === null) {
      errors.push(`scripts/${dir}: metadata.tags 必须是字符串数组（或省略）`);
    }
    const match = stringArray(metadata.match);
    if (metadata.match !== undefined && match === null) {
      errors.push(`scripts/${dir}: metadata.match 必须是字符串数组（或省略）`);
    }

    entries.push({
      id,
      name,
      school,
      description,
      author,
      version,
      entry,
      path: `scripts/${id}/script.js`,
      homepage,
      url,
      tags: tags || [],
      match: match || [],
      minAppVersion,
      updatedAt
    });
  }

  entries.sort(
    (a, b) =>
      a.school.localeCompare(b.school, "zh-CN") ||
      a.name.localeCompare(b.name, "zh-CN") ||
      a.id.localeCompare(b.id)
  );

  return { entries, errors };
}

function buildIndex() {
  const { entries, errors } = collectMetadata();

  const updatedAt = entries.reduce((latest, entry) => {
    if (!entry.updatedAt) return latest;
    if (!latest) return entry.updatedAt;
    return entry.updatedAt > latest ? entry.updatedAt : latest;
  }, "");

  const index = {
    schemaVersion: SCHEMA_VERSION,
    name: INDEX_NAME,
    ...(updatedAt ? { updatedAt } : {}),
    scripts: entries.map((entry) => {
      const item = {
        id: entry.id,
        name: entry.name,
        school: entry.school,
        description: entry.description,
        author: entry.author,
        version: entry.version,
        entry: entry.entry,
        path: entry.path
      };
      if (entry.homepage) item.homepage = entry.homepage;
      if (entry.url) item.url = entry.url;
      if (entry.tags.length > 0) item.tags = entry.tags;
      if (entry.match.length > 0) item.match = entry.match;
      if (entry.minAppVersion) item.minAppVersion = entry.minAppVersion;
      if (entry.updatedAt) item.updatedAt = entry.updatedAt;
      return item;
    })
  };

  return { index, errors };
}

function renderIndex(index) {
  return `${JSON.stringify(index, null, 2)}\n`;
}

function escapeMarkdownCell(value) {
  return String(value || "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();
}

function renderScriptsMarkdown(index) {
  const lines = [
    "# 脚本列表",
    "",
    "> 本文件由 `npm run build-index` 自动生成，请勿手动编辑。",
    "",
    `共 ${index.scripts.length} 个脚本。`,
    ""
  ];

  if (index.scripts.length === 0) {
    lines.push("暂无脚本。欢迎按照 [贡献指南](CONTRIBUTING.md) 提交你的适配脚本。");
    lines.push("");
    return `${lines.join("\n")}`;
  }

  lines.push("| 学校 | 脚本 | 版本 | 作者 | 适配域名 | 说明 |");
  lines.push("| --- | --- | --- | --- | --- | --- |");

  for (const script of index.scripts) {
    const pathLink = script.url || `scripts/${script.id}/script.js`;
    const match = (script.match || []).join("、");
    lines.push(
      `| ${escapeMarkdownCell(script.school)} | [${escapeMarkdownCell(
        script.name
      )}](${pathLink}) | ${escapeMarkdownCell(
        script.version
      )} | ${escapeMarkdownCell(script.author)} | ${escapeMarkdownCell(
        match
      )} | ${escapeMarkdownCell(script.description)} |`
    );
  }

  lines.push("");
  return `${lines.join("\n")}`;
}

function compareOrWrite(filePath, content, checkOnly) {
  const exists = fs.existsSync(filePath);
  const current = exists ? fs.readFileSync(filePath, "utf8") : null;
  if (current === content) return true;

  if (checkOnly) {
    console.error(
      `✗ ${path.relative(ROOT, filePath)} 未与 scripts/ 中的元数据保持同步，请运行 npm run build-index`
    );
    return false;
  }

  fs.writeFileSync(filePath, content, "utf8");
  console.log(`✓ 已生成 ${path.relative(ROOT, filePath)}`);
  return true;
}

function main() {
  const checkOnly = process.argv.includes("--check");
  const { index, errors } = buildIndex();

  if (errors.length > 0) {
    console.error("发现元数据错误：");
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  const indexContent = renderIndex(index);
  const scriptsContent = renderScriptsMarkdown(index);

  let ok = true;
  ok = compareOrWrite(INDEX_PATH, indexContent, checkOnly) && ok;
  ok = compareOrWrite(SCRIPTS_MD_PATH, scriptsContent, checkOnly) && ok;

  if (!ok) {
    process.exitCode = 1;
    return;
  }

  if (checkOnly) {
    console.log(`✓ 索引已同步，共 ${index.scripts.length} 个脚本`);
  } else {
    console.log(`完成，共 ${index.scripts.length} 个脚本`);
  }
}

module.exports = {
  ROOT,
  SCRIPTS_DIR,
  INDEX_PATH,
  SCRIPTS_MD_PATH,
  buildIndex,
  renderIndex,
  renderScriptsMarkdown,
  collectMetadata
};

if (require.main === module) {
  main();
}
