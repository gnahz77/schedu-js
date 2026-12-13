# SchedU JS 导入脚本编写规范

本文档定义 SchedU「JS 脚本解析」模式所需脚本的标准结构、入口函数、返回格式与注意事项。

## 1. 执行环境

脚本由 SchedU 在用户当前打开的教务系统网页中执行。

- 脚本可以直接访问 `document`、`window`、`location` 等网页对象。
- 脚本运行前，用户已经登录并打开了课表页面。
- 脚本不能访问 Flutter/Dart 代码，也不能直接读写 SchedU 的数据库。
- 脚本必须同步执行并返回结果，**不支持返回 `Promise` / 异步函数**。
- 每次点击「解析导入」时，脚本会重新执行一次。

> 如果课表数据需要异步请求才能获取，请让用户在页面上先完成加载，再点击解析；或者将脚本改为解析页面中已经渲染出的数据。

## 2. 入口函数

脚本必须定义一个入口函数。默认函数名为：

```js
function parseSchedule() {
  // ...
  return { success: true, courses: [] };
}
```

如果使用其他函数名，必须在 `metadata.json` 的 `entry` 字段中声明，例如：

```json
{
  "entry": "parseMySchoolSchedule"
}
```

入口函数名必须是合法的 JavaScript 标识符（字母、数字、下划线、`$`，且不能以数字开头）。

入口函数会被 SchedU 使用如下方式调用（示意）：

```js
(function () {
  try {
    // 你的脚本内容
    if (typeof parseSchedule !== "function") {
      return { success: false, error: "脚本未定义入口函数 parseSchedule()" };
    }
    var result = parseSchedule();
    if (result && typeof result.then === "function") {
      return { success: false, error: "暂不支持异步脚本" };
    }
    if (Array.isArray(result)) {
      result = { success: true, courses: result };
    }
    return result;
  } catch (e) {
    return { success: false, error: "脚本执行出错: " + e.message };
  }
})();
```

脚本应当在顶层声明入口函数，不要使用 `export`、`import`、CommonJS `require` 等模块语法。

## 3. 返回值

入口函数有两种合法返回形式。

### 3.1 直接返回课程数组（推荐用于简单脚本）

```js
function parseSchedule() {
  return [
    {
      name: "高等数学",
      position: "教学楼A101",
      teacher: "张老师",
      weeks: [1, 2, 3, 4, 5, 6, 7, 8],
      day: 1,
      sections: [1, 2]
    }
  ];
}
```

### 3.2 返回结果对象（推荐，可携带错误信息）

```js
function parseSchedule() {
  const courses = [];

  // ...解析课程...

  if (courses.length === 0) {
    return {
      success: false,
      error: "未找到课程，请确认已打开课表页面"
    };
  }

  return {
    success: true,
    courses: courses
  };
}
```

字段说明：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `success` | boolean | 否 | 是否成功；省略时客户端会根据 `courses` 是否为数组自动判断 |
| `courses` | array | 是 | 课程对象数组 |
| `error` | string | 否 | 失败原因，会显示给用户 |
| `message` | string | 否 | 失败时的备用说明字段 |

如果返回对象且 `success: false`，客户端会直接展示 `error`（或 `message`）。

## 4. 课程字段

每个课程对象必须包含以下字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | string | 课程名称 |
| `position` | string | 上课地点；未知时使用空字符串 `""` |
| `teacher` | string | 教师姓名；未知时使用空字符串 `""` |
| `weeks` | number[] | 上课周次，例如 `[1,2,3,4]` |
| `day` | number | 星期几，`1` 表示周一，`7` 表示周日 |
| `sections` | number[] | 节次，例如 `[1,2]` |

示例：

```js
{
  name: "大学英语",
  position: "外语楼B201",
  teacher: "李老师",
  weeks: [1, 2, 3, 4, 5, 8, 9, 10],
  day: 2,
  sections: [3, 4]
}
```

### 4.1 多节课、多天、多地点

同一门课程如果在一周内出现在不同的星期、节次或地点，请拆分为多条记录：

```js
[
  { name: "体育", position: "东操场", teacher: "王老师", weeks: [1,2,3], day: 3, sections: [5,6] },
  { name: "体育", position: "体育馆", teacher: "王老师", weeks: [4,5,6], day: 5, sections: [7,8] }
]
```

### 4.2 周次展开

`weeks` 必须展开为具体周次数组，不要返回 `"1-16周"` 这类字符串。客户端虽然兼容部分数字字符串和范围写法，但推荐脚本自行展开：

```js
function expandWeeks(start, end) {
  const weeks = [];
  for (let i = start; i <= end; i++) weeks.push(i);
  return weeks;
}
```

单双周请在脚本中过滤：

```js
weeks = weeks.filter((week) => week % 2 === 1); // 单周
weeks = weeks.filter((week) => week % 2 === 0); // 双周
```

### 4.3 数据校验

SchedU 客户端会对每条课程进行校验：

- `name`、`position`、`teacher` 必须是字符串
- `day` 必须是 1~7 的整数
- `weeks` 必须是非空整数数组，且每个值 >= 1
- `sections` 必须是非空整数数组，且每个值 >= 1

不合法的单条课程会被跳过；如果没有任何合法课程，界面会提示「脚本未返回有效的课程数据」。

## 5. 脚本编写建议

### 5.1 选择器尽量稳定

优先使用语义明确的属性和结构，避免依赖容易变化的随机 class 名：

```js
const table = document.querySelector("table.timetable");
const rows = table.querySelectorAll("tbody tr");
```

如果页面结构有多个版本，可以在脚本中做兼容分支：

```js
const table = document.querySelector("table.timetable, table#kcb");
```

### 5.2 处理空单元格和合并单元格

课表中大量使用 `rowspan` / `colspan`，请确保：

- 空单元格跳过
- 合并单元格对应的星期、节次计算正确
- 同一门课程跨多个节次时，展开为对应节次数组

### 5.3 从表头确定星期

不要假设「第 2 列一定是周一」。从表头文本中读取星期，建立列到星期的映射：

```js
const weekdayMap = {
  一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7
};

function weekdayFromText(text) {
  const match = text.match(/(?:星期|周)([一二三四五六日天])/);
  return match ? weekdayMap[match[1]] : null;
}
```

### 5.4 处理 iframe 中的课表

部分教务系统会把课表放在 iframe 中。如果 iframe 与主页面同源，可以递归读取：

```js
function collectDocuments(rootDocument) {
  const documents = [rootDocument];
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
      // 跨域 iframe 无法访问
    }
  }
  return documents;
}

const tables = [];
for (const doc of collectDocuments(document)) {
  tables.push(...doc.querySelectorAll("table"));
}
```

跨域 iframe 无法通过 JavaScript 读取，这种情况下请让用户直接在课表所在页面打开，或由学校系统提供同源页面。

### 5.5 解析失败时给出明确原因

```js
if (!table) {
  return {
    success: false,
    error: "未找到课表表格，请确认已打开课表页面，或联系脚本作者更新选择器"
  };
}
```

### 5.6 不要在脚本中保存状态

每次解析请从当前页面重新读取数据，不要依赖上一次执行的全局变量。SchedU 每次点击「解析导入」都会重新注入并执行脚本。

### 5.7 控制脚本体积

请提交未压缩、可读的源码。不要提交混淆代码、动态加载的远程代码或 `eval` 执行的外部内容。

## 6. 调试

在教务系统页面中，可以通过浏览器开发者工具或 SchedU 的调试方式执行脚本，检查返回值：

```js
copy(JSON.stringify(parseSchedule(), null, 2));
```

也可以临时加入：

```js
console.log("courses", courses);
```

SchedU 当前不会展示 `console.log` 输出，建议在脚本中通过 `success/error` 返回调试信息，或在浏览器中调试。

## 7. 安全与隐私要求

提交到本仓库的脚本必须遵守以下要求：

- 不得读取、存储、上传账号、密码、Cookie、Token 等敏感信息。
- 不得将页面内容发送到外部服务器。
- 不得修改教务系统页面内容或提交表单。
- 不得执行与课程解析无关的网络请求。
- 不得使用 `eval`、`new Function`、动态 `import()` 等方式执行远程代码。
- 不得包含挖矿、广告、跳转、自动点击等副作用代码。
- 不得绕过学校的访问控制或爬取用户无权访问的数据。

违反上述要求的脚本会被拒绝合并。

## 8. 兼容性

- 客户端会兼容返回课程数组、`{success, courses}` 对象、部分数字字符串和 `1-16` 周次范围写法。
- 客户端目前只导入课程数据，不导入时间表（`timer`）配置。
- 如果脚本使用了较新的 JavaScript 语法，请确认 Android WebView 版本支持。建议使用 ES2015+ 但避免过于前沿的语法。
