import { describe, expect, it } from "vitest";
import {
  JSON_EXCEL_MAX_COLUMNS,
  JSON_EXCEL_MAX_INPUT_BYTES,
  JSON_EXCEL_MAX_ROWS,
  buildJsonExcelTable,
  columnLetter,
  jsonToExcel,
  sanitizeSheetName,
} from "./json-excel";

const decoder = new TextDecoder();

/** 读取 STORE 模式 ZIP 的全部条目（按本地文件头顺序，遇中央目录停止） */
function unzipStore(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Map<string, string>();
  let pos = 0;
  while (pos + 30 <= bytes.length && view.getUint32(pos, true) === 0x04034b50) {
    const size = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = decoder.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    out.set(name, decoder.decode(bytes.subarray(dataStart, dataStart + size)));
    pos = dataStart + size;
  }
  return out;
}

describe("columnLetter", () => {
  it("映射 0→A、25→Z、26→AA、701→ZZ、702→AAA", () => {
    expect(columnLetter(0)).toBe("A");
    expect(columnLetter(25)).toBe("Z");
    expect(columnLetter(26)).toBe("AA");
    expect(columnLetter(51)).toBe("AZ");
    expect(columnLetter(701)).toBe("ZZ");
    expect(columnLetter(702)).toBe("AAA");
  });
});

describe("sanitizeSheetName", () => {
  it("替换非法字符、去首尾单引号、限 31 字符，空值回退 Sheet1", () => {
    expect(sanitizeSheetName("Sheet1")).toBe("Sheet1");
    expect(sanitizeSheetName("a[b]:c*d?e/f\\g")).toBe("a_b__c_d_e_f_g");
    expect(sanitizeSheetName("  'name'  ")).toBe("name");
    expect(sanitizeSheetName("")).toBe("Sheet1");
    expect(sanitizeSheetName("   ")).toBe("Sheet1");
    expect(sanitizeSheetName("''")).toBe("Sheet1");
    const long = "长".repeat(40);
    expect(Array.from(sanitizeSheetName(long))).toHaveLength(31);
  });
});

describe("buildJsonExcelTable", () => {
  it("对象数组按字段并集建表，缺失字段为空单元格", () => {
    const result = buildJsonExcelTable([
      { name: "Ada", age: 30 },
      { name: "Bob", city: "X" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.table.columns).toEqual(["name", "age", "city"]);
    expect(result.table.rows).toEqual([
      ["Ada", 30, null],
      ["Bob", null, "X"],
    ]);
  });

  it("嵌套对象与数组默认按 JSON 文本写入，可开启点路径展开", () => {
    const value = { a: 1, b: { c: 2, d: { e: 3 } }, arr: [1, 2] };
    const plain = buildJsonExcelTable(value);
    expect(plain.ok).toBe(true);
    if (plain.ok) {
      expect(plain.table.columns).toEqual(["a", "b", "arr"]);
      expect(plain.table.rows[0]).toEqual([1, '{"c":2,"d":{"e":3}}', "[1,2]"]);
    }
    const expanded = buildJsonExcelTable(value, { expandNested: true });
    expect(expanded.ok).toBe(true);
    if (expanded.ok) {
      expect(expanded.table.columns).toEqual(["a", "b.c", "b.d.e", "arr"]);
      expect(expanded.table.rows[0]).toEqual([1, 2, 3, "[1,2]"]);
    }
  });

  it("展开嵌套最多 4 层，更深的子对象保留为 JSON 文本，空对象也保留为文本", () => {
    const deep = { a: { b: { c: { d: { e: 1 } } } } };
    const result = buildJsonExcelTable(deep, { expandNested: true });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.table.columns).toEqual(["a.b.c.d"]);
      expect(result.table.rows[0]).toEqual(['{"e":1}']);
    }
    const empty = buildJsonExcelTable({ a: {} }, { expandNested: true });
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.table.columns).toEqual(["a"]);
      expect(empty.table.rows[0]).toEqual(["{}"]);
    }
  });

  it("标量数组转换为单列 value，混合数组同样单列", () => {
    const result = buildJsonExcelTable([1, "a", null, true]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.table.columns).toEqual(["value"]);
      expect(result.table.rows).toEqual([[1], ["a"], [null], [true]]);
    }
    const mixed = buildJsonExcelTable([{ a: 1 }, 2]);
    expect(mixed.ok).toBe(true);
    if (mixed.ok) {
      expect(mixed.table.columns).toEqual(["value"]);
      expect(mixed.table.rows).toEqual([['{"a":1}'], [2]]);
    }
  });

  it("空数组、空对象、全为空对象的数组返回 nodata；标量顶层返回 unsupported", () => {
    expect(buildJsonExcelTable([])).toEqual({ ok: false, error: "nodata" });
    expect(buildJsonExcelTable({})).toEqual({ ok: false, error: "nodata" });
    expect(buildJsonExcelTable([{}, {}])).toEqual({ ok: false, error: "nodata" });
    expect(buildJsonExcelTable(42)).toEqual({ ok: false, error: "unsupported" });
    expect(buildJsonExcelTable("text")).toEqual({ ok: false, error: "unsupported" });
    expect(buildJsonExcelTable(null)).toEqual({ ok: false, error: "unsupported" });
  });

  it("列数超过上限返回 too-many-columns，行数超过上限返回 too-many-rows", () => {
    const wide: Record<string, number> = {};
    for (let i = 0; i < JSON_EXCEL_MAX_COLUMNS + 1; i += 1) wide[`k${i}`] = i;
    expect(buildJsonExcelTable(wide)).toEqual({ ok: false, error: "too-many-columns" });
    const tall = new Array<number>(JSON_EXCEL_MAX_ROWS + 1).fill(1);
    expect(buildJsonExcelTable(tall)).toEqual({ ok: false, error: "too-many-rows" });
  });

  it("单对象生成一行，列顺序与字段顺序一致", () => {
    const result = buildJsonExcelTable({ b: 2, a: "x" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.table.columns).toEqual(["b", "a"]);
      expect(result.table.rows).toEqual([[2, "x"]]);
    }
  });
});

describe("jsonToExcel", () => {
  it("空输入、非法 JSON、超出大小上限分别返回错误码", () => {
    expect(jsonToExcel("")).toEqual({ ok: false, error: "empty" });
    expect(jsonToExcel("   ")).toEqual({ ok: false, error: "empty" });
    expect(jsonToExcel("{oops")).toEqual({ ok: false, error: "invalid" });
    const huge = "a".repeat(JSON_EXCEL_MAX_INPUT_BYTES + 10);
    expect(jsonToExcel(huge)).toEqual({ ok: false, error: "too-large" });
  });

  it("生成合法 XLSX 包：含 6 个标准部件、冻结首行、加粗表头与内联字符串", () => {
    const result = jsonToExcel(
      '[{"name":"Ada","age":30,"active":true,"note":null},{"name":"Bo<&>","age":2.5,"active":false,"note":"x"}]',
      { sheetName: "用户 列表/2027" }
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.table.sheetName).toBe("用户 列表_2027");
    expect(result.bytes[0]).toBe(0x50);
    expect(result.bytes[1]).toBe(0x4b);

    const files = unzipStore(result.bytes);
    expect([...files.keys()].sort()).toEqual(
      [
        "[Content_Types].xml",
        "_rels/.rels",
        "xl/_rels/workbook.xml.rels",
        "xl/styles.xml",
        "xl/workbook.xml",
        "xl/worksheets/sheet1.xml",
      ].sort()
    );

    const contentTypes = files.get("[Content_Types].xml")!;
    expect(contentTypes).toContain("spreadsheetml.sheet.main+xml");
    expect(contentTypes).toContain("/xl/worksheets/sheet1.xml");
    expect(contentTypes).toContain("spreadsheetml.styles+xml");

    const workbook = files.get("xl/workbook.xml")!;
    expect(workbook).toContain('name="用户 列表_2027"');
    expect(workbook).toContain('r:id="rId1"');
    expect(files.get("xl/_rels/workbook.xml.rels")!).toContain("worksheets/sheet1.xml");
    expect(files.get("xl/_rels/workbook.xml.rels")!).toContain("styles.xml");
    expect(files.get("xl/styles.xml")!).toContain("<b/>");

    const sheet = files.get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain('<pane ySplit="1" topLeftCell="A2"');
    expect(sheet).toContain("<cols>");
    expect(sheet).toContain('<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">name</t></is></c>');
    expect(sheet).toContain('<c r="B2"><v>30</v></c>');
    expect(sheet).toContain('<c r="B3"><v>2.5</v></c>');
    expect(sheet).toContain('<c r="C2" t="b"><v>1</v></c>');
    expect(sheet).toContain('<c r="C3" t="b"><v>0</v></c>');
    expect(sheet).toContain('<c r="D2"/>');
    // XML 特殊字符被转义，不能出现裸标签
    expect(sheet).toContain("Bo&lt;&amp;&gt;");
    expect(sheet).not.toContain("Bo<&>");
  });

  it("中文与含 XML 特殊字符的键名安全写入工作表", () => {
    const result = jsonToExcel('{"<键>":"值 & 更多"}');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const sheet = unzipStore(result.bytes).get("xl/worksheets/sheet1.xml")!;
    expect(sheet).toContain("&lt;键&gt;");
    expect(sheet).toContain("值 &amp; 更多");
  });
});
