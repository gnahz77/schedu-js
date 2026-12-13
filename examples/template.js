/**
 * SchedU 教务导入脚本模板
 *
 * 使用方法：
 * 1. 复制本文件为 scripts/<你的脚本ID>/script.js
 * 2. 复制 examples/template.metadata.json 为同目录下的 metadata.json 并修改字段
 * 3. 在真实教务系统页面中打开课表，调整选择器与解析逻辑
 * 4. 运行 npm run validate:fix && npm run validate
 *
 * 入口函数：parseSchedule()
 * 返回格式：课程数组，或 { success: true, courses: [...] }
 */
function parseSchedule() {
  const courses = [];

  // ============================================================
  // 1. 找到课表容器
  // ============================================================
  // 请根据目标教务系统的页面结构调整选择器。
  // 可以使用浏览器开发者工具检查课表表格的 id、class 或层级。
  const table =
    document.querySelector("table.timetable") ||
    document.querySelector("table#kcb") ||
    document.querySelector("table");

  if (!table) {
    return {
      success: false,
      error: "未找到课表表格，请确认已登录并打开课表页面"
    };
  }

  // ============================================================
  // 2. 建立星期与列的映射
  // ============================================================
  // 很多教务系统的表头形如：节次 | 星期一 | 星期二 | ...
  // 不要假设固定列号，请从表头文本中读取。
  const weekdayMap = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    日: 7,
    天: 7
  };

  function weekdayFromText(text) {
    const match = String(text || "").match(/(?:星期|周)([一二三四五六日天])/);
    return match ? weekdayMap[match[1]] : null;
  }

  function parseSectionRange(text) {
    // 兼容 "1-2节"、"第1-2节"、"1,2" 等写法
    const match = String(text || "").match(
      /第?\s*(\d{1,2})\s*(?:[-~－至到]\s*(\d{1,2}))?\s*节?/
    );
    if (!match) return null;
    const start = parseInt(match[1], 10);
    const end = match[2] ? parseInt(match[2], 10) : start;
    if (!start || !end || end < start) return null;
    const sections = [];
    for (let i = start; i <= end; i++) sections.push(i);
    return sections;
  }

  function parseWeeks(text) {
    const weeks = [];
    const value = String(text || "");
    const rangeRegex = /(\d{1,2})\s*[-~－至到]\s*(\d{1,2})\s*周/g;
    let match;
    while ((match = rangeRegex.exec(value))) {
      const start = parseInt(match[1], 10);
      const end = parseInt(match[2], 10);
      for (let i = start; i <= end; i++) weeks.push(i);
    }
    if (weeks.length === 0) {
      const singleRegex = /(\d{1,2})\s*周/g;
      while ((match = singleRegex.exec(value))) {
        weeks.push(parseInt(match[1], 10));
      }
    }
    // 单双周处理示例：
    // if (/单周/.test(value)) weeks = weeks.filter((w) => w % 2 === 1);
    // if (/双周/.test(value)) weeks = weeks.filter((w) => w % 2 === 0);
    return Array.from(new Set(weeks)).filter((w) => w >= 1).sort((a, b) => a - b);
  }

  // ============================================================
  // 3. 遍历表格并解析课程
  // ============================================================
  const rows = Array.from(table.rows);
  if (rows.length === 0) {
    return { success: false, error: "课表表格为空" };
  }

  // 从表头行建立列 -> 星期映射
  const columnToDay = {};
  const headerRow = rows.find((row) => {
    const days = Array.from(row.cells)
      .map((cell) => weekdayFromText(cell.innerText || cell.textContent))
      .filter((day) => day !== null);
    return days.length >= 3;
  });

  if (!headerRow) {
    return {
      success: false,
      error: "未能从表头识别星期，请调整脚本中的表头解析逻辑"
    };
  }

  Array.from(headerRow.cells).forEach((cell, columnIndex) => {
    const day = weekdayFromText(cell.innerText || cell.textContent);
    if (day === null) return;
    const colspan = Math.max(1, cell.colSpan || 1);
    for (let i = 0; i < colspan; i++) {
      columnToDay[columnIndex + i] = day;
    }
  });

  const headerIndex = rows.indexOf(headerRow);

  for (let rowIndex = headerIndex + 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];
    const cells = Array.from(row.cells);
    if (cells.length === 0) continue;

    // 第一列通常是节次
    const sections = parseSectionRange(cells[0].innerText || cells[0].textContent);
    if (!sections) continue;

    for (let columnIndex = 1; columnIndex < cells.length; columnIndex++) {
      const cell = cells[columnIndex];
      const day = columnToDay[columnIndex];
      if (!day) continue;

      const text = (cell.innerText || cell.textContent || "").trim();
      if (!text) continue;

      const weeks = parseWeeks(text);
      if (weeks.length === 0) {
        // 没有周次信息的单元格通常不是课程，跳过
        continue;
      }

      // 简单示例：按换行拆分课程信息
      // 真实系统请根据 DOM 结构精确读取课程名、教师、地点
      const lines = text
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .filter((line) => !/(?:周|节)/.test(line));

      if (lines.length === 0) continue;

      const course = {
        name: lines[0],
        teacher: lines[1] || "",
        position: lines[2] || "",
        weeks: weeks,
        day: day,
        sections: sections
      };

      courses.push(course);
    }
  }

  // 去重
  const unique = [];
  const seen = new Set();
  for (const course of courses) {
    const key = JSON.stringify(course);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(course);
  }

  if (unique.length === 0) {
    return {
      success: false,
      error:
        "未解析到课程。请确认已打开课表页面，或根据你学校的页面结构修改 script.js"
    };
  }

  return { success: true, courses: unique };
}
