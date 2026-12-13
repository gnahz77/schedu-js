#!/usr/bin/env node
/**
 * 使用最小 DOM 模拟测试 scripts/generic-table/script.js。
 * 该测试不依赖 jsdom，只覆盖通用脚本需要的 table.rows / cell 结构。
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const SCRIPT_PATH = path.join(ROOT, "scripts", "generic-table", "script.js");

function cell(text, colspan = 1, rowspan = 1) {
  return { innerText: text, textContent: text, colSpan: colspan, rowSpan: rowspan };
}

function row(cells) {
  return { cells };
}

function createMockDocument() {
  const header = row([
    cell("节次"),
    cell("星期一"),
    cell("星期二"),
    cell("星期三"),
    cell("星期四"),
    cell("星期五")
  ]);

  const firstDataRow = row([
    cell("1-2节"),
    cell("高等数学\n张三\nA101\n1-16周"),
    cell(""),
    cell("大学英语\n李四\nB201\n1-8周"),
    cell(""),
    cell("")
  ]);

  const secondDataRow = row([
    cell("3-4节"),
    cell(""),
    cell("线性代数\n王五\nC301\n1-8周,10-12周"),
    cell(""),
    cell(""),
    cell("")
  ]);

  const table = { rows: [header, firstDataRow, secondDataRow] };

  return {
    querySelectorAll(selector) {
      if (selector === "table") return [table];
      return [];
    }
  };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function findCourse(courses, name) {
  return courses.find((course) => course.name === name);
}

function run() {
  const script = fs.readFileSync(SCRIPT_PATH, "utf8");
  const context = {
    document: createMockDocument(),
    console: console
  };
  vm.createContext(context);

  vm.runInContext(script, context, { filename: SCRIPT_PATH });

  assert(
    typeof context.parseSchedule === "function",
    "脚本未导出 parseSchedule 函数"
  );

  const result = context.parseSchedule();

  assert(result && result.success === true, "脚本返回 success=false");
  assert(Array.isArray(result.courses), "脚本未返回 courses 数组");
  assert(result.courses.length === 3, `课程数量应为 3，实际为 ${result.courses.length}`);

  const math = findCourse(result.courses, "高等数学");
  assert(math, "未解析到高等数学");
  assert(math.teacher === "张三", "高等数学教师解析错误");
  assert(math.position === "A101", "高等数学地点解析错误");
  assert(math.day === 1, "高等数学星期解析错误");
  assert(
    JSON.stringify(math.sections) === JSON.stringify([1, 2]),
    "高等数学节次解析错误"
  );
  assert(
    math.weeks.length === 16 && math.weeks[0] === 1 && math.weeks[15] === 16,
    "高等数学周次解析错误"
  );

  const english = findCourse(result.courses, "大学英语");
  assert(english, "未解析到大学英语");
  assert(english.day === 3, "大学英语星期解析错误");
  assert(english.weeks.length === 8, "大学英语周次解析错误");

  const linearAlgebra = findCourse(result.courses, "线性代数");
  assert(linearAlgebra, "未解析到线性代数");
  assert(linearAlgebra.day === 2, "线性代数星期解析错误");
  assert(
    JSON.stringify(linearAlgebra.sections) === JSON.stringify([3, 4]),
    "线性代数节次解析错误"
  );
  assert(
    JSON.stringify(linearAlgebra.weeks) ===
      JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12]),
    "线性代数多段周次解析错误"
  );

  console.log("✓ 通用表格脚本测试通过（3 门课程）");
}

try {
  run();
} catch (error) {
  console.error(`✗ 通用表格脚本测试失败：${error.message}`);
  if (error.stack) console.error(error.stack);
  process.exitCode = 1;
}
