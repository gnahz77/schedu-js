#!/usr/bin/env node
/**
 * 校验脚本仓库：
 * - metadata.json 必填字段与类型
 * - id / 目录名一致性
 * - script.js 是否存在、语法是否正确
 * - 入口函数是否声明
 * - 是否包含不安全或不受支持的写法
 * - index.json / SCRIPTS.md 是否与元数据同步
 *
 * 用法：node tools/validate.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const {
  ROOT,
  SCRIPTS_DIR,
  INDEX_PATH,
  SCRIPTS_MD_PATH,
  buildIndex,
  renderIndex,
  renderScriptsMarkdown
} = require("./build-index");

const ENTRY_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function checkScriptSyntax(filePath, entry, errors, warnings) {
  const script = readText(filePath);
  const relative = path.relative(ROOT, filePath);

  if (script.trim().length === 0) {
    errors.push(`${relative}: 脚本内容为空`);
    return;
  }

  try {
    new vm.Script(script, { filename: relative });
  } catch (error) {
    errors.push(`${relative}: JavaScript 语法错误：${error.message}`);
    return;
  }

  const escapedEntry = entry.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const declaresEntry = new RegExp(
    `(?:function\\s+${escapedEntry}\\s*\\(|(?:const|let|var)\\s+${escapedEntry}\\s*=|(?:window\\.)?${escapedEntry}\\s*=)`
  ).test(script);

  if (!declaresEntry) {
    errors.push(
      `${relative}: 未找到入口函数 ${entry} 的声明（function ${entry}() / const ${entry} = ...）`
    );
  }

  if (new RegExp(`async\\s+function\\s+${escapedEntry}\\b`).test(script)) {
    errors.push(
      `${relative}: 入口函数 ${entry} 不能是 async 函数，客户端暂不支持异步脚本`
    );
  }

  if (/\bexport\s+|\bimport\s+/.test(script)) {
    errors.push(`${relative}: 不支持 ES Module 的 export/import 语法`);
  }

  if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(script)) {
    errors.push(`${relative}: 禁止使用 eval / new Function 执行动态代码`);
  }

  if (/\bdocument\s*\.\s*cookie\b|\blocalStorage\b|\bsessionStorage\b/.test(script)) {
    warnings.push(
      `${relative}: 检测到 Cookie / Web Storage 访问，请确认没有读取或上传敏感信息`
    );
  }

  if (/\bfetch\s*\(|\bXMLHttpRequest\b/.test(script)) {
    warnings.push(
      `${relative}: 检测到网络请求。客户端不支持异步脚本，请确认脚本仍能同步返回结果`
    );
  }
}

function checkIndexSync(index, errors) {
  const expectedIndex = renderIndex(index);
  const expectedScripts = renderScriptsMarkdown(index);

  if (!fs.existsSync(INDEX_PATH)) {
    errors.push("缺少 index.json，请运行 npm run build-index");
  } else if (readText(INDEX_PATH) !== expectedIndex) {
    errors.push("index.json 与 scripts/ 元数据不同步，请运行 npm run build-index");
  }

  if (!fs.existsSync(SCRIPTS_MD_PATH)) {
    errors.push("缺少 SCRIPTS.md，请运行 npm run build-index");
  } else if (readText(SCRIPTS_MD_PATH) !== expectedScripts) {
    errors.push("SCRIPTS.md 与 scripts/ 元数据不同步，请运行 npm run build-index");
  }
}

function main() {
  const errors = [];
  const warnings = [];
  const { index, errors: buildErrors } = buildIndex();

  errors.push(...buildErrors);

  if (fs.existsSync(SCRIPTS_DIR)) {
    const dirs = fs
      .readdirSync(SCRIPTS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => entry.name)
      .sort();

    for (const dir of dirs) {
      const metadataPath = path.join(SCRIPTS_DIR, dir, "metadata.json");
      const scriptPath = path.join(SCRIPTS_DIR, dir, "script.js");
      if (!fs.existsSync(metadataPath) || !fs.existsSync(scriptPath)) {
        continue; // buildIndex 已报告
      }

      let metadata;
      try {
        metadata = JSON.parse(readText(metadataPath));
      } catch (error) {
        errors.push(
          `scripts/${dir}/metadata.json: JSON 解析失败：${error.message}`
        );
        continue;
      }

      const entry =
        typeof metadata.entry === "string" && metadata.entry.trim()
          ? metadata.entry.trim()
          : "parseSchedule";

      if (!ENTRY_PATTERN.test(entry)) {
        errors.push(
          `scripts/${dir}: 入口函数名 "${entry}" 不是合法的 JavaScript 标识符`
        );
        continue;
      }

      checkScriptSyntax(scriptPath, entry, errors, warnings);
    }
  }

  if (buildErrors.length === 0) {
    checkIndexSync(index, errors);
  }

  if (warnings.length > 0) {
    console.warn("警告：");
    for (const warning of warnings) console.warn(`  - ${warning}`);
  }

  if (errors.length > 0) {
    console.error("校验失败：");
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log(`✓ 校验通过：${index.scripts.length} 个脚本`);
}

if (require.main === module) {
  main();
}
