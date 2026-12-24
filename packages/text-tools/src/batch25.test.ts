import { describe, expect, it } from "vitest";
import { buildHtmlTable, escapeHtmlText, integerToWords, parseDelimited, usdToWords } from "./index";

describe("delimited text to HTML table", () => {
  it("parses CSV with quotes, escaped quotes, embedded newlines and delimiters", () => {
    expect(parseDelimited('name,note\nAlice,"hello, world"\nBob,"say ""hi""\nnext line"')).toEqual([
      ["name", "note"],
      ["Alice", "hello, world"],
      ["Bob", 'say "hi"\nnext line'],
    ]);
    expect(parseDelimited("a\tb\tc\n1\t2\t3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
    expect(parseDelimited("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseDelimited("")).toEqual([]);
    expect(parseDelimited("   \n  ")).toEqual([]);
    expect(parseDelimited("a,b\n\n1,2\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    // 引号内的逗号不应影响分隔符识别（分号分隔的文件）
    expect(parseDelimited('"a,b";c\n"d,e";f')).toEqual([
      ["a,b", "c"],
      ["d,e", "f"],
    ]);
    // 自定义分隔符只接受单个字符，非法时回退自动识别
    expect(parseDelimited("a,b\n1,2", "||")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseDelimited("a|b\n1|2", "|")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("builds escaped HTML tables with header, caption and class options", () => {
    expect(escapeHtmlText(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
    const rows = parseDelimited('列A,列B\n<script>,1\n"多行\n内容",2');
    const html = buildHtmlTable(rows, { caption: "示例 <表>", className: "data-table" });
    expect(html).toBe(
      [
        '<table class="data-table">',
        "  <caption>示例 &lt;表&gt;</caption>",
        "  <thead>",
        "    <tr><th>列A</th><th>列B</th></tr>",
        "  </thead>",
        "  <tbody>",
        "    <tr><td>&lt;script&gt;</td><td>1</td></tr>",
        "    <tr><td>多行<br>内容</td><td>2</td></tr>",
        "  </tbody>",
        "</table>",
      ].join("\n"),
    );
    const plain = buildHtmlTable([["a"], ["b", "c"]], { header: false, lineBreaks: false });
    expect(plain).toBe(["<table>", "  <tbody>", "    <tr><td>a</td><td></td></tr>", "    <tr><td>b</td><td>c</td></tr>", "  </tbody>", "</table>"].join("\n"));
    expect(buildHtmlTable([])).toBe("");
    expect(buildHtmlTable([["only"]], { header: true })).toBe(
      ["<table>", "  <thead>", "    <tr><th>only</th></tr>", "  </thead>", "</table>"].join("\n"),
    );
    // 超过 20 万行时不能因展开参数过多而栈溢出
    const huge = Array.from({ length: 200_000 }, (_, index) => ["a", String(index)]);
    const hugeHtml = buildHtmlTable(huge, { header: false });
    expect(hugeHtml.endsWith("</table>")).toBe(true);
    expect(hugeHtml.split("\n").length).toBe(200_004);
  });
});

describe("US dollar amount in words", () => {
  it("converts integers to English words", () => {
    expect(integerToWords(0)).toBe("ZERO");
    expect(integerToWords(7)).toBe("SEVEN");
    expect(integerToWords(19)).toBe("NINETEEN");
    expect(integerToWords(21)).toBe("TWENTY-ONE");
    expect(integerToWords(100)).toBe("ONE HUNDRED");
    expect(integerToWords(105)).toBe("ONE HUNDRED FIVE");
    expect(integerToWords(1234)).toBe("ONE THOUSAND TWO HUNDRED THIRTY-FOUR");
    expect(integerToWords(1000000)).toBe("ONE MILLION");
    expect(integerToWords(1000000001)).toBe("ONE BILLION ONE");
    expect(() => integerToWords(-1)).toThrow("amount");
    expect(() => integerToWords(-0.5)).toThrow("amount");
    expect(() => integerToWords(Number.NaN)).toThrow("amount");
    expect(() => integerToWords(Number.POSITIVE_INFINITY)).toThrow("amount");
    expect(integerToWords(999_999_999_999_999n)).toBe(
      "NINE HUNDRED NINETY-NINE TRILLION NINE HUNDRED NINETY-NINE BILLION NINE HUNDRED NINETY-NINE MILLION NINE HUNDRED NINETY-NINE THOUSAND NINE HUNDRED NINETY-NINE",
    );
    expect(() => integerToWords(1000000000000000)).toThrow("toolarge");
  });

  it("formats check and fraction styles with rounding", () => {
    expect(usdToWords("0")).toMatchObject({
      dollars: 0,
      cents: 0,
      checkText: "ZERO DOLLARS AND NO CENTS",
      fractionText: "ZERO AND 00/100 DOLLARS",
    });
    expect(usdToWords(1).checkText).toBe("ONE DOLLAR AND NO CENTS");
    expect(usdToWords("0.01")).toMatchObject({
      cents: 1,
      checkText: "ZERO DOLLARS AND ONE CENT",
      fractionText: "ZERO AND 01/100 DOLLARS",
    });
    expect(usdToWords("21.05")).toMatchObject({
      cents: 5,
      checkText: "TWENTY-ONE DOLLARS AND FIVE CENTS",
      fractionText: "TWENTY-ONE AND 05/100 DOLLARS",
    });
    const big = usdToWords("1,234,567.89");
    expect(big.checkText).toBe(
      "ONE MILLION TWO HUNDRED THIRTY-FOUR THOUSAND FIVE HUNDRED SIXTY-SEVEN DOLLARS AND EIGHTY-NINE CENTS",
    );
    expect(big.fractionText).toBe(
      "ONE MILLION TWO HUNDRED THIRTY-FOUR THOUSAND FIVE HUNDRED SIXTY-SEVEN AND 89/100 DOLLARS",
    );
    expect(usdToWords("$100.5").checkText).toBe("ONE HUNDRED DOLLARS AND FIFTY CENTS");
    // 超过两位小数四舍五入并进位
    expect(usdToWords("0.999")).toMatchObject({ dollars: 1, cents: 0, checkText: "ONE DOLLAR AND NO CENTS" });
    expect(usdToWords("12.345").checkText).toBe("TWELVE DOLLARS AND THIRTY-FIVE CENTS");
    expect(usdToWords("0.004").checkText).toBe("ZERO DOLLARS AND NO CENTS");
    expect(() => usdToWords("abc")).toThrow("amount");
    expect(() => usdToWords("-5")).toThrow("amount");
    expect(() => usdToWords(Number.NaN)).toThrow("amount");
    expect(() => usdToWords("10000000000000000")).toThrow("toolarge");
    // 前导零不应被算进 15 位上限
    expect(usdToWords("0000000000000001.5")).toMatchObject({ dollars: 1, cents: 50 });
    expect(usdToWords("000000000000000000000.99").checkText).toBe("ZERO DOLLARS AND NINETY-NINE CENTS");
    // 省略整数位或小数位的小数写法
    expect(usdToWords(".5")).toMatchObject({ dollars: 0, cents: 50, checkText: "ZERO DOLLARS AND FIFTY CENTS" });
    expect(usdToWords("1.")).toMatchObject({ dollars: 1, cents: 0, checkText: "ONE DOLLAR AND NO CENTS" });
    expect(() => usdToWords(".")).toThrow("amount");
  });
});
