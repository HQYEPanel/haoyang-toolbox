import { describe, expect, it } from "vitest";

import { ToolRegistry, defineTool } from "./index";

describe("ToolRegistry", () => {
  const dedupe = defineTool({
    meta: {
      id: "text-dedupe",
      category: "text",
      status: "stable",
      tags: ["文本", "去重"],
      keywords: ["dedupe", "chongfu"],
    },
    run: (input: string) => input,
  });

  const jsonFormat = defineTool({
    meta: {
      id: "json-format",
      category: "file",
      status: "stable",
      tags: ["JSON"],
      keywords: ["json", "format"],
    },
    run: (input: string) => input,
  });

  it("registers, gets and lists tools", () => {
    const registry = new ToolRegistry().register(dedupe, jsonFormat);
    expect(registry.list().map((m) => m.id)).toEqual(["text-dedupe", "json-format"]);
    expect(registry.has("json-format")).toBe(true);
    expect(registry.get("json-format")?.meta.category).toBe("file");
    expect(registry.get("missing")).toBeUndefined();
  });

  it("rejects duplicate ids", () => {
    const registry = new ToolRegistry().register(dedupe);
    expect(() => registry.register(dedupe)).toThrow(/text-dedupe/);
  });

  it("searches by id, tag, keyword and extra localized text", () => {
    const registry = new ToolRegistry().register(dedupe, jsonFormat);
    expect(registry.search("").length).toBe(2);
    expect(registry.search("chongfu").map((m) => m.id)).toEqual(["text-dedupe"]);
    expect(registry.search("json").map((m) => m.id)).toEqual(["json-format"]);
    expect(
      registry
        .search("格式化", { extraText: (id) => (id === "json-format" ? ["JSON 格式化"] : []) })
        .map((m) => m.id)
    ).toEqual(["json-format"]);
    expect(registry.search("不存在")).toEqual([]);
  });
});
