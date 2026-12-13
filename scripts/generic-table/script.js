/**
 * SchedU 通用表格课表解析脚本（启发式）
 *
 * 适用范围：
 * - 课表以 <table> 展示
 * - 表头包含「星期一」「周一」「Monday」等星期信息
 * - 行标题包含节次，如「第1-2节」「1-2」
 * - 单元格文本中包含课程名、教师、地点和周次
 *
 * 这不是针对某所学校的精确适配脚本。若你的教务系统结构较复杂，
 * 请复制本脚本到新目录，并按页面结构调整选择器和解析逻辑。
 *
 * 入口函数：parseSchedule()
 * 返回：{ success: true, courses: [...] }
 */
function parseSchedule() {
  const WEEKDAY_MAP = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    日: 7,
    天: 7
  };
  const EN_WEEKDAY_MAP = {
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
    sun: 7
  };

  function toText(element) {
    return element ? element.innerText || element.textContent || "" : "";
  }

  function inline(text) {
    return String(text || "")
      .replace(/ /g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function weekdayFromText(text) {
    const value = inline(text);
    if (!value) return null;

    const cn = value.match(/(?:星期|周)\s*([一二三四五六日天])/);
    if (cn) return WEEKDAY_MAP[cn[1]] || null;

    const en = value.match(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:day)?\b/i);
    if (en) return EN_WEEKDAY_MAP[en[1].toLowerCase()] || null;

    return null;
  }

  function chineseToNumber(text) {
    const value = String(text || "").trim();
    if (!value) return null;
    if (/^\d+$/.test(value)) return parseInt(value, 10);

    const digits = {
      一: 1,
      二: 2,
      三: 3,
      四: 4,
      五: 5,
      六: 6,
      七: 7,
      八: 8,
      九: 9,
      十: 10
    };
    if (value === "十") return 10;
    if (/^十[一二三四五六七八九]$/.test(value)) {
      return 10 + digits[value[1]];
    }
    if (/^[一二三四五六七八九]十$/.test(value)) {
      return digits[value[0]] * 10;
    }
    if (/^[一二三四五六七八九]十[一二三四五六七八九]$/.test(value)) {
      return digits[value[0]] * 10 + digits[value[2]];
    }
    if (/^[一二三四五六七八九]$/.test(value)) {
      return digits[value];
    }
    return null;
  }

  function parseSectionRange(text) {
    const value = inline(text);
    if (!value) return null;

    let match = value.match(
      /第?\s*([一二三四五六七八九十\d]{1,3})\s*(?:[-~－至到]\s*([一二三四五六七八九十\d]{1,3}))?\s*节/
    );
    if (!match) {
      match = value.match(
        /^([0-9]{1,2})\s*(?:[-~－至到]\s*([0-9]{1,2}))?$/
      );
    }
    if (!match) {
      match = value.match(
        /([0-9]{1,2})\s*[-~－至到]\s*([0-9]{1,2})/
      );
    }
    if (!match) return null;

    const start = chineseToNumber(match[1]);
    const end = match[2] ? chineseToNumber(match[2]) : start;
    if (!start || !end || end < start || start > 30 || end > 30) return null;

    const sections = [];
    for (let i = start; i <= end; i++) sections.push(i);
    return sections;
  }

  function parseWeeks(text) {
    const value = inline(text);
    const weeks = new Set();

    let match;
    const rangeRegex = /(?:第\s*)?(\d{1,2})\s*[-~－至到]\s*(\d{1,2})\s*周/g;
    while ((match = rangeRegex.exec(value))) {
      const start = parseInt(match[1], 10);
      const end = parseInt(match[2], 10);
      if (start < 1 || end < start) continue;
      for (let i = start; i <= Math.min(end, 60); i++) weeks.add(i);
    }

    const listRegex = /(?:第\s*)?((?:\d{1,2}\s*[,，、]\s*)+\d{1,2})\s*周/g;
    while ((match = listRegex.exec(value))) {
      match[1]
        .split(/[,，、]/)
        .map((item) => parseInt(item.trim(), 10))
        .filter((item) => item >= 1 && item <= 60)
        .forEach((item) => weeks.add(item));
    }

    if (weeks.size === 0) {
      const singleRegex = /(?:第\s*)?(\d{1,2})\s*周/g;
      while ((match = singleRegex.exec(value))) {
        const week = parseInt(match[1], 10);
        if (week >= 1 && week <= 60) weeks.add(week);
      }
    }

    let result = Array.from(weeks).sort((a, b) => a - b);
    if (/单周|单数周/.test(value)) {
      result = result.filter((week) => week % 2 === 1);
    } else if (/双周|双数周/.test(value)) {
      result = result.filter((week) => week % 2 === 0);
    }
    return result;
  }

  function looksLikeLocation(text) {
    const value = inline(text);
    return (
      /楼|室|教室|实验室|馆|场|中心|校区|校区|教学楼|实验楼/.test(value) ||
      /^[A-Za-z]?\s*\d{2,4}[A-Za-z]?$/.test(value) ||
      /\d{3,4}/.test(value)
    );
  }

  function looksLikeTeacher(text) {
    const value = inline(text).replace(/(?:老师|教师|教授)$/, "");
    if (/^[一-龥]{2,4}$/.test(value)) return true;
    if (/^[A-Za-z][A-Za-z.\s]{1,30}$/.test(value)) return true;
    if (/^[一-龥]{2,4}(?:[,，、][一-龥]{2,4})+$/.test(value)) {
      return true;
    }
    return false;
  }

  function splitCourseBlocks(text) {
    const normalized = String(text || "")
      .replace(/\r/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return normalized
      .split(/\n\s*[-—_]{3,}\s*\n|\n\s*\n+/)
      .map((block) => block.trim())
      .filter(Boolean);
  }

  function parseCourseBlock(block, day, sections, weeks) {
    const lines = block
      .split(/\n+/)
      .map((line) => inline(line))
      .filter(Boolean);

    if (lines.length === 0) return null;

    let teacher = "";
    let position = "";
    const remaining = [];

    for (const line of lines) {
      const teacherMatch = line.match(
        /^(?:授课教师|任课教师|教师|老师)\s*[:：]\s*(.+)$/
      );
      if (teacherMatch) {
        teacher = teacherMatch[1].trim();
        continue;
      }

      const positionMatch = line.match(
        /^(?:上课地点|上课教室|地点|教室|场地)\s*[:：]\s*(.+)$/
      );
      if (positionMatch) {
        position = positionMatch[1].trim();
        continue;
      }

      remaining.push(line);
    }

    const clean = remaining.filter((line) => {
      if (/^第?\s*[\d,，、\-~－至到\s]+周(?:\(.*\))?$/.test(line)) return false;
      if (
        /^第?\s*[\d一二三四五六七八九十]+\s*(?:[-~－至到]\s*[\d一二三四五六七八九十]+)?\s*节$/.test(
          line
        )
      ) {
        return false;
      }
      if (/^(?:星期|周)[一二三四五六日天]$/.test(line)) return false;
      return true;
    });

    if (clean.length === 0) return null;

    const name = clean[0];
    const extras = clean.slice(1);
    const used = new Set();

    for (let i = 0; i < extras.length; i++) {
      const line = extras[i];
      if (!position && looksLikeLocation(line)) {
        position = line;
        used.add(i);
        continue;
      }
      if (!teacher && looksLikeTeacher(line)) {
        teacher = line;
        used.add(i);
        continue;
      }
    }

    const leftovers = extras.filter((_, index) => !used.has(index));
    if (!teacher && !position) {
      if (leftovers.length >= 2) {
        teacher = leftovers[0];
        position = leftovers[1];
      } else if (leftovers.length === 1) {
        if (looksLikeLocation(leftovers[0])) {
          position = leftovers[0];
        } else {
          teacher = leftovers[0];
        }
      }
    } else if (!teacher && leftovers.length > 0) {
      teacher = leftovers[0];
    } else if (!position && leftovers.length > 0) {
      position = leftovers[0];
    }

    if (!name) return null;

    return {
      name: name,
      position: position,
      teacher: teacher,
      weeks: weeks,
      day: day,
      sections: sections
    };
  }

  function buildGrid(rows) {
    const grid = [];

    rows.forEach((row, rowIndex) => {
      if (!grid[rowIndex]) grid[rowIndex] = [];
      let column = 0;
      const cells = Array.from(row.cells || []);

      for (const cell of cells) {
        while (grid[rowIndex][column]) column++;

        const colspan = Math.max(1, cell.colSpan || 1);
        const rowspan = Math.max(1, cell.rowSpan || 1);

        for (
          let r = rowIndex;
          r < rowIndex + rowspan && r < rows.length;
          r++
        ) {
          if (!grid[r]) grid[r] = [];
          for (let c = column; c < column + colspan; c++) {
            grid[r][c] = {
              cell: cell,
              originRow: rowIndex,
              originCol: column
            };
          }
        }

        column += colspan;
      }
    });

    return grid;
  }

  function analyzeHeader(grid) {
    let best = null;

    const maxHeaderRows = Math.min(grid.length, 6);
    for (let rowIndex = 0; rowIndex < maxHeaderRows; rowIndex++) {
      const row = grid[rowIndex] || [];
      const columnToDay = new Map();
      const seenCells = new Set();

      row.forEach((entry, column) => {
        if (!entry || seenCells.has(entry.cell)) return;
        seenCells.add(entry.cell);

        const day = weekdayFromText(toText(entry.cell));
        if (!day) return;

        const colspan = Math.max(1, entry.cell.colSpan || 1);
        for (let i = 0; i < colspan; i++) {
          if (!columnToDay.has(column + i)) {
            columnToDay.set(column + i, day);
          }
        }
      });

      if (columnToDay.size >= 3) {
        if (!best || columnToDay.size > best.columnToDay.size) {
          best = {
            headerRow: rowIndex,
            columnToDay: columnToDay
          };
        }
      }
    }

    return best;
  }

  function parseTable(grid, header, output) {
    for (let rowIndex = header.headerRow + 1; rowIndex < grid.length; rowIndex++) {
      const row = grid[rowIndex] || [];
      if (row.length === 0) continue;

      const sectionEntry = row.find(
        (entry) => entry && entry.originCol === 0
      );
      if (!sectionEntry) continue;

      const sections = parseSectionRange(toText(sectionEntry.cell));
      if (!sections) continue;

      const seenCells = new Set();

      for (let column = 1; column < row.length; column++) {
        const entry = row[column];
        if (!entry) continue;
        if (entry.originCol === 0) continue;
        if (seenCells.has(entry.cell)) continue;
        seenCells.add(entry.cell);

        const day =
          header.columnToDay.get(entry.originCol) ||
          header.columnToDay.get(column);
        if (!day) continue;

        const text = toText(entry.cell).trim();
        if (!text) continue;

        const weeks = parseWeeks(text);
        if (weeks.length === 0) continue;

        const blocks = splitCourseBlocks(text);
        for (const block of blocks) {
          const course = parseCourseBlock(block, day, sections, weeks);
          if (course) output.push(course);
        }
      }
    }
  }

  function collectDocuments(rootDocument) {
    const documents = [];
    try {
      documents.push(rootDocument);
      const frames = rootDocument.querySelectorAll("iframe, frame");
      for (const frame of frames) {
        try {
          const frameDocument =
            frame.contentDocument ||
            (frame.contentWindow && frame.contentWindow.document);
          if (frameDocument) {
            documents.push(...collectDocuments(frameDocument));
          }
        } catch (error) {
          // 跨域 iframe 无法访问，忽略
        }
      }
    } catch (error) {
      // 忽略访问异常
    }
    return documents;
  }

  const candidates = [];
  const tables = [];
  for (const doc of collectDocuments(document)) {
    tables.push(...Array.from(doc.querySelectorAll("table")));
  }

  for (const table of tables) {
    const rows = Array.from(table.rows || []);
    if (rows.length < 3) continue;

    try {
      const grid = buildGrid(rows);
      const header = analyzeHeader(grid);
      if (!header) continue;

      candidates.push({
        grid: grid,
        header: header,
        score: header.columnToDay.size * 10 + rows.length
      });
    } catch (error) {
      // 忽略结构异常的表格，继续尝试其他表格
      console.warn("SchedU: 跳过无法解析的表格", error);
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  let courses = [];
  for (const candidate of candidates) {
    const parsed = [];
    try {
      parseTable(candidate.grid, candidate.header, parsed);
    } catch (error) {
      console.warn("SchedU: 解析表格时出错", error);
    }
    if (parsed.length > 0) {
      courses = parsed;
      break;
    }
  }

  const seen = new Set();
  const unique = [];
  for (const course of courses) {
    const key = [
      course.name,
      course.teacher,
      course.position,
      course.day,
      course.sections.join(","),
      course.weeks.join(",")
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(course);
  }

  if (unique.length === 0) {
    return {
      success: false,
      error:
        "未解析到课程。请确认已登录并打开课表页面；如果页面结构较特殊，请复制本脚本并按学校页面结构调整选择器"
    };
  }

  return {
    success: true,
    courses: unique
  };
}
