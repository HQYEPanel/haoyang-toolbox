import { describe, expect, it } from "vitest";
import {
  JSON_TREE_MAX_BYTES,
  appendChildAtPath,
  childCountOf,
  convertToType,
  countNodes,
  defaultExpanded,
  flattenTree,
  formatJson,
  getAtPath,
  moveArrayItem,
  nodeKind,
  parseJsonTree,
  pathKey,
  removeAtPath,
  renameKeyAtPath,
  rekeyExpanded,
  setNodeTypeAtPath,
  setValueAtPath,
  valueFromInput,
  type JsonValue,
} from "./json-tree";

describe("parseJsonTree", () => {
  it("空输入、非法 JSON 与过深/过大输入返回对应错误码", () => {
    expect(parseJsonTree("")).toEqual({ ok: false, error: "empty" });
    expect(parseJsonTree("   ")).toEqual({ ok: false, error: "empty" });
    expect(parseJsonTree("{bad")).toEqual({ ok: false, error: "invalid" });
    const huge = `"${"a".repeat(JSON_TREE_MAX_BYTES)}"`;
    expect(parseJsonTree(huge)).toEqual({ ok: false, error: "too-large" });
    const many = `[${new Array(5000).fill("0").join(",")}]`;
    expect(parseJsonTree(many)).toEqual({ ok: false, error: "too-many-nodes" });
  });

  it("合法 JSON 返回解析值（含标量根与 null）", () => {
    expect(parseJsonTree('{"a":[1,true,null]}')).toEqual({
      ok: true,
      value: { a: [1, true, null] },
    });
    expect(parseJsonTree("null")).toEqual({ ok: true, value: null });
    expect(parseJsonTree('"text"')).toEqual({ ok: true, value: "text" });
  });
});

describe("kind / count helpers", () => {
  it("nodeKind、childCountOf、countNodes 与 pathKey", () => {
    const value: JsonValue = { a: [1, 2], b: null, c: { d: "x" } };
    expect(nodeKind(value)).toBe("object");
    expect(nodeKind([])).toBe("array");
    expect(nodeKind(null)).toBe("null");
    expect(nodeKind("s")).toBe("string");
    expect(nodeKind(1)).toBe("number");
    expect(nodeKind(false)).toBe("boolean");
    expect(childCountOf(value)).toBe(3);
    expect(childCountOf([1, 2])).toBe(2);
    expect(childCountOf("abc")).toBe(0);
    expect(countNodes(value)).toBe(7);
    expect(countNodes(null)).toBe(1);
    expect(pathKey(["a", 1, "b"])).toBe('["a",1,"b"]');
    expect(pathKey([])).toBe("[]");
  });
});

describe("getAtPath / setValueAtPath / removeAtPath", () => {
  const root: JsonValue = { a: 1, items: [{ name: "x" }, { name: "y" }], flag: true };

  it("按路径取值；缺失键、类型不匹配或越界返回 undefined", () => {
    expect(getAtPath(root, [])).toEqual(root);
    expect(getAtPath(root, ["a"])).toBe(1);
    expect(getAtPath(root, ["items", 1, "name"])).toBe("y");
    expect(getAtPath(root, ["missing"])).toBeUndefined();
    expect(getAtPath(root, ["items", 9])).toBeUndefined();
    expect(getAtPath(root, ["items", "name"])).toBeUndefined();
    expect(getAtPath(root, ["a", "deeper"])).toBeUndefined();
  });

  it("不可变替换值：原根不被修改，路径无效时原样返回", () => {
    const next = setValueAtPath(root, ["items", 0, "name"], "z");
    expect(getAtPath(next, ["items", 0, "name"])).toBe("z");
    expect(getAtPath(root, ["items", 0, "name"])).toBe("x");
    expect(next).not.toBe(root);
    expect(setValueAtPath(root, ["items", 99], 1)).toBe(root);
    expect(setValueAtPath(root, ["missing"], 1)).toBe(root);
    expect(setValueAtPath(root, [], "replaced")).toBe("replaced");
    expect(setValueAtPath(root, ["a"], 2)).toEqual({ a: 2, items: [{ name: "x" }, { name: "y" }], flag: true });
  });

  it("删除对象键与数组元素（数组前移），根节点不可删除", () => {
    const noFlag = removeAtPath(root, ["flag"]);
    expect(noFlag).toEqual({ a: 1, items: [{ name: "x" }, { name: "y" }] });
    expect("flag" in (noFlag as Record<string, JsonValue>)).toBe(false);
    const noFirst = removeAtPath(root, ["items", 0]);
    expect(noFirst).toEqual({ a: 1, items: [{ name: "y" }], flag: true });
    expect(getAtPath(root, ["items", 0, "name"])).toBe("x");
    expect(removeAtPath(root, [])).toBe(root);
    expect(removeAtPath(root, ["missing"])).toBe(root);
    expect(removeAtPath(root, ["items", 9])).toBe(root);
  });
});

describe("renameKeyAtPath", () => {
  const root: JsonValue = { a: 1, b: 2, nested: { x: 1, y: 2 } };

  it("重命名保持键顺序并返回新根，支持嵌套父对象", () => {
    const top = renameKeyAtPath(root, [], "a", "z");
    expect(top.ok).toBe(true);
    if (top.ok) expect(Object.keys(top.root as Record<string, JsonValue>)).toEqual(["z", "b", "nested"]);
    const nested = renameKeyAtPath(root, ["nested"], "x", "  x2  ");
    expect(nested.ok).toBe(true);
    if (nested.ok) expect(Object.keys(getAtPath(nested.root, ["nested"]) as Record<string, JsonValue>)).toEqual(["x2", "y"]);
    expect(root).toEqual({ a: 1, b: 2, nested: { x: 1, y: 2 } });
  });

  it("空名、重名、缺失键与非法父路径返回失败原因", () => {
    expect(renameKeyAtPath(root, [], "a", "   ")).toEqual({ ok: false, reason: "empty" });
    expect(renameKeyAtPath(root, [], "a", "b")).toEqual({ ok: false, reason: "duplicate" });
    expect(renameKeyAtPath(root, [], "missing", "c")).toEqual({ ok: false, reason: "missing" });
    expect(renameKeyAtPath(root, ["a"], "x", "c")).toEqual({ ok: false, reason: "missing" });
    expect(renameKeyAtPath(root, [], "a", "a")).toEqual({ ok: true, root });
  });
});

describe("appendChildAtPath / moveArrayItem", () => {
  it("对象追加唯一键 newKey / newKey2，数组追加空字符串，标量不动作", () => {
    const obj: JsonValue = { a: 1 };
    const first = appendChildAtPath(obj, []);
    expect(first).toEqual({ a: 1, newKey: "" });
    const second = appendChildAtPath(first, []);
    expect(second).toEqual({ a: 1, newKey: "", newKey2: "" });
    const arr: JsonValue = [1, 2];
    expect(appendChildAtPath(arr, [])).toEqual([1, 2, ""]);
    expect(appendChildAtPath("scalar" as JsonValue, [])).toBe("scalar");
    expect(appendChildAtPath({ nested: { a: 1 } }, ["nested"])).toEqual({ nested: { a: 1, newKey: "" } });
    expect(obj).toEqual({ a: 1 });
  });

  it("数组元素上移/下移，边界与非数组不动作", () => {
    const arr: JsonValue = ["a", "b", "c"];
    expect(moveArrayItem(arr, [], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveArrayItem(arr, [], 1, 1)).toEqual(["a", "c", "b"]);
    expect(moveArrayItem(arr, [], 0, -1)).toBe(arr);
    expect(moveArrayItem(arr, [], 2, 1)).toBe(arr);
    const nested: JsonValue = { list: [1, 2] };
    expect(moveArrayItem(nested, ["list"], 0, 1)).toEqual({ list: [2, 1] });
    expect(moveArrayItem(nested, ["missing"], 0, 1)).toBe(nested);
    expect(nested).toEqual({ list: [1, 2] });
  });
});

describe("convertToType / setNodeTypeAtPath", () => {
  it("各种类型转换规则", () => {
    expect(convertToType("abc", "string")).toBe("abc");
    expect(convertToType(5, "string")).toBe("5");
    expect(convertToType(true, "string")).toBe("true");
    expect(convertToType(null, "string")).toBe("");
    expect(convertToType({ a: 1 }, "string")).toBe('{"a":1}');
    expect(convertToType([1], "string")).toBe("[1]");

    expect(convertToType("12.5", "number")).toBe(12.5);
    expect(convertToType(" 7 ", "number")).toBe(7);
    expect(convertToType("", "number")).toBe(0);
    expect(convertToType("abc", "number")).toBe(0);
    expect(convertToType(true, "number")).toBe(1);
    expect(convertToType(false, "number")).toBe(0);
    expect(convertToType(null, "number")).toBe(0);
    expect(convertToType({ a: 1 }, "number")).toBe(0);

    expect(convertToType("false", "boolean")).toBe(false);
    expect(convertToType("0", "boolean")).toBe(false);
    expect(convertToType("", "boolean")).toBe(false);
    expect(convertToType("true", "boolean")).toBe(true);
    expect(convertToType("abc", "boolean")).toBe(true);
    expect(convertToType(0, "boolean")).toBe(false);
    expect(convertToType(2, "boolean")).toBe(true);
    expect(convertToType(null, "boolean")).toBe(false);
    expect(convertToType([], "boolean")).toBe(false);
    expect(convertToType([0], "boolean")).toBe(true);
    expect(convertToType({}, "boolean")).toBe(false);
    expect(convertToType({ a: 1 }, "boolean")).toBe(true);

    expect(convertToType("x", "null")).toBeNull();
    const obj = { a: 1 };
    expect(convertToType(obj, "object")).toBe(obj);
    expect(convertToType("x", "object")).toEqual({});
    expect(convertToType([1], "object")).toEqual({});
    expect(convertToType([1], "array")).toEqual([1]);
    expect(convertToType("x", "array")).toEqual([]);
    expect(convertToType({ a: 1 }, "array")).toEqual([]);
  });

  it("setNodeTypeAtPath 不可变更新节点类型，支持根节点", () => {
    const root: JsonValue = { count: "5", nested: { keep: true } };
    const next = setNodeTypeAtPath(root, ["count"], "number");
    expect(next).toEqual({ count: 5, nested: { keep: true } });
    expect(root).toEqual({ count: "5", nested: { keep: true } });
    expect(setNodeTypeAtPath(root, ["nested"], "array")).toEqual({ count: "5", nested: [] });
    expect(setNodeTypeAtPath("5" as JsonValue, [], "number")).toBe(5);
    expect(setNodeTypeAtPath(root, ["missing"], "number")).toBe(root);
  });
});

describe("valueFromInput", () => {
  it("字符串原样保留，数字严格校验，布尔接受 true/false，null 保持", () => {
    expect(valueFromInput("abc", "  spaced  ")).toEqual({ ok: true, value: "  spaced  " });
    expect(valueFromInput(1, "3.5")).toEqual({ ok: true, value: 3.5 });
    expect(valueFromInput(1, "  -2e3 ")).toEqual({ ok: true, value: -2000 });
    expect(valueFromInput(1, "")).toEqual({ ok: false });
    expect(valueFromInput(1, "abc")).toEqual({ ok: false });
    expect(valueFromInput(1, "NaN")).toEqual({ ok: false });
    expect(valueFromInput(false, "TRUE")).toEqual({ ok: true, value: true });
    expect(valueFromInput(false, "false")).toEqual({ ok: true, value: false });
    expect(valueFromInput(false, "yes")).toEqual({ ok: false });
    expect(valueFromInput(null, "anything")).toEqual({ ok: true, value: null });
  });
});

describe("flattenTree / defaultExpanded / rekeyExpanded / formatJson", () => {
  const root: JsonValue = { name: "Ada", tags: ["a", "b"], empty: {} };

  it("默认展开两层：根与一级容器展开，二级节点可见", () => {
    const expanded = defaultExpanded(root);
    expect([...expanded].sort()).toEqual(['[]', '["tags"]'].sort());
    const rows = flattenTree(root, expanded);
    expect(rows.map((row) => [...row.path].join(".") || "$")).toEqual([
      "$",
      "name",
      "tags",
      "tags.0",
      "tags.1",
      "empty",
    ]);
    const byPath = new Map(rows.map((row) => [pathKey(row.path), row]));
    const rootRow = byPath.get("[]")!;
    expect(rootRow).toMatchObject({ keyName: null, index: null, kind: "object", depth: 0, parentKind: "root", childCount: 3, siblingCount: 0, expanded: true });
    const nameRow = byPath.get('["name"]')!;
    expect(nameRow).toMatchObject({ keyName: "name", index: null, kind: "string", depth: 1, parentKind: "object", childCount: 0, siblingCount: 3, expanded: false });
    const tagsRow = byPath.get('["tags"]')!;
    expect(tagsRow).toMatchObject({ kind: "array", childCount: 2, expanded: true, siblingCount: 3 });
    const itemRow = byPath.get('["tags",0]')!;
    expect(itemRow).toMatchObject({ keyName: null, index: 0, kind: "string", depth: 2, parentKind: "array", siblingCount: 2, expanded: false });
    const emptyRow = byPath.get('["empty"]')!;
    expect(emptyRow).toMatchObject({ kind: "object", childCount: 0, expanded: false });
  });

  it("折叠集合为空时只显示根行；数组根按索引展开", () => {
    expect(flattenTree(root, new Set())).toHaveLength(1);
    const arrRoot: JsonValue = [1, null];
    const rows = flattenTree(arrRoot, new Set([pathKey([])]));
    expect(rows.map((row) => row.kind)).toEqual(["array", "number", "null"]);
    expect(rows[1]).toMatchObject({ index: 0, keyName: null, parentKind: "array", siblingCount: 2 });
  });

  it("标量根只有一行且不会展开", () => {
    const rows = flattenTree("x" as JsonValue, new Set([pathKey([])]));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "string", childCount: 0, expanded: false });
  });

  it("rekeyExpanded 同步替换路径前缀", () => {
    const expanded = new Set([pathKey([]), pathKey(["a"]), pathKey(["a", "b"]), pathKey(["a", 1]), pathKey(["c"])]);
    const next = rekeyExpanded(expanded, ["a"], ["z"]);
    expect([...next].sort()).toEqual(
      [pathKey([]), pathKey(["z"]), pathKey(["z", "b"]), pathKey(["z", 1]), pathKey(["c"])].sort()
    );
  });

  it("formatJson 输出 2 空格缩进", () => {
    expect(formatJson({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(formatJson(null)).toBe("null");
  });
});
