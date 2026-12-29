import { describe, expect, it } from "vitest";
import {
  RECOMMENDED_TOOL_IDS,
  detectClipboardKind,
  dismissClipboard,
  portalStore,
  previewClipboardText,
  recommendClipboardTools,
  setClipboardText,
} from "./portal";
import { CATALOG } from "./tools/catalog";

describe("detectClipboardKind", () => {
  it("识别空内容、JSON 对象/数组与非法 JSON", () => {
    expect(detectClipboardKind("")).toBe("empty");
    expect(detectClipboardKind("  \n\t ")).toBe("empty");
    expect(detectClipboardKind('{"a":1}')).toBe("json");
    expect(detectClipboardKind(" [1, 2, 3] ")).toBe("json");
    expect(detectClipboardKind("{not: json}")).toBe("text");
    expect(detectClipboardKind("[broken")).toBe("text");
  });

  it("识别 URL、时间戳与超长数字", () => {
    expect(detectClipboardKind("https://example.com/path?q=1")).toBe("url");
    expect(detectClipboardKind("http://example.com")).toBe("url");
    expect(detectClipboardKind("1700000000")).toBe("timestamp");
    expect(detectClipboardKind("1700000000000")).toBe("timestamp");
    expect(detectClipboardKind("123456789")).toBe("text");
    expect(detectClipboardKind("12345678901234")).toBe("text");
  });

  it("识别 Base64，避免误判普通单词", () => {
    expect(detectClipboardKind("SGVsbG8gd29ybGQ=")).toBe("base64");
    expect(detectClipboardKind("QWxhZGRpbjpvcGVuIHNlc2FtZQ==")).toBe("base64");
    expect(detectClipboardKind("aGVsbG8=")).toBe("base64");
    expect(detectClipboardKind("helloworld")).toBe("text");
    expect(detectClipboardKind("hello world")).toBe("text");
  });
});

describe("recommendClipboardTools", () => {
  it("按内容类型返回推荐工具", () => {
    expect(recommendClipboardTools("")).toEqual([]);
    expect(recommendClipboardTools('{"a":1}')).toEqual(["json-format", "jsondiff", "json-query"]);
    expect(recommendClipboardTools("https://example.com")).toEqual(["codec", "text-dedupe"]);
    expect(recommendClipboardTools("SGVsbG8gd29ybGQ=")).toEqual(["decode", "codec"]);
    expect(recommendClipboardTools("1700000000")).toEqual(["timestamp"]);
    expect(recommendClipboardTools("hello world")).toEqual([
      "text-dedupe",
      "line-tools",
      "text-compare",
      "calc",
    ]);
  });

  it("推荐工具与首页推荐列表全部存在于工具目录", () => {
    const ids = new Set(CATALOG.filter((tool) => tool.status !== "planned").map((tool) => tool.id));
    for (const id of RECOMMENDED_TOOL_IDS) expect(ids.has(id)).toBe(true);
    const samples = ['{"a":1}', "https://example.com", "SGVsbG8gd29ybGQ=", "1700000000", "hello"];
    for (const sample of samples) {
      for (const id of recommendClipboardTools(sample)) expect(ids.has(id)).toBe(true);
    }
  });
});

describe("previewClipboardText", () => {
  it("去除首尾空白，过长时截断并加省略号", () => {
    expect(previewClipboardText("  hello  ")).toBe("hello");
    const long = "a".repeat(300);
    expect(previewClipboardText(long)).toBe(`${"a".repeat(240)}…`);
    expect(previewClipboardText(long, 10)).toBe("aaaaaaaaaa…");
  });
});

describe("clipboard panel state", () => {
  it("设置与关闭剪贴板面板", () => {
    expect(portalStore.clipboardText).toBeNull();
    setClipboardText("hello");
    expect(portalStore.clipboardText).toBe("hello");
    setClipboardText("");
    expect(portalStore.clipboardText).toBe("");
    dismissClipboard();
    expect(portalStore.clipboardText).toBeNull();
  });
});
