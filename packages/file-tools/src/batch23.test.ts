import { describe, expect, it } from "vitest";
import {
  buildDirectoryTree,
  createSseParser,
  formatSseEvent,
  parseSseStream,
  renderTreeMarkdown,
  renderTreeText,
  treeToPaths,
} from "./index";

describe("directory tree builder", () => {
  const input = [
    "# 项目结构",
    "src/index.ts",
    "src/components/Button.vue",
    "src/components/Modal.vue",
    "src\\utils\\a.ts",
    "docs/",
    "README.md",
  ].join("\n");

  it("renders box and ascii trees with directories first", () => {
    const result = buildDirectoryTree(input);
    expect(result.dirs).toBe(4);
    expect(result.files).toBe(5);
    expect(result.skipped).toBe(0);
    expect(renderTreeText(result.root, { rootName: "project" })).toBe(
      [
        "project",
        "├── docs/",
        "├── src/",
        "│   ├── components/",
        "│   │   ├── Button.vue",
        "│   │   └── Modal.vue",
        "│   ├── utils/",
        "│   │   └── a.ts",
        "│   └── index.ts",
        "└── README.md",
      ].join("\n"),
    );
    expect(renderTreeText(result.root, { rootName: "", style: "ascii" })).toBe(
      [
        "|-- docs/",
        "|-- src/",
        "|   |-- components/",
        "|   |   |-- Button.vue",
        "|   |   `-- Modal.vue",
        "|   |-- utils/",
        "|   |   `-- a.ts",
        "|   `-- index.ts",
        "`-- README.md",
      ].join("\n"),
    );
  });

  it("renders markdown and converts back to paths", () => {
    const result = buildDirectoryTree("b/x.txt\nb/y.txt\na/z.txt");
    expect(renderTreeMarkdown(result.root, { rootName: "root" })).toBe(
      ["- root", "  - a/", "    - z.txt", "  - b/", "    - x.txt", "    - y.txt"].join("\n"),
    );
    expect(renderTreeMarkdown(result.root, { rootName: "" })).toBe(["- a/", "  - z.txt", "- b/", "  - x.txt", "  - y.txt"].join("\n"));
    expect(treeToPaths(result.root)).toEqual(["a/", "a/z.txt", "b/", "b/x.txt", "b/y.txt"]);
    expect(treeToPaths(result.root, "root")).toEqual(["root/a/", "root/a/z.txt", "root/b/", "root/b/x.txt", "root/b/y.txt"]);
  });

  it("handles comments, conflicts and node limits", () => {
    const empty = buildDirectoryTree("\n  \n# 注释\n/\n.\\..");
    expect(empty.root.children).toEqual([]);
    expect(empty.dirs).toBe(0);
    expect(empty.files).toBe(0);
    expect(empty.skipped).toBe(2);

    const conflict = buildDirectoryTree("a\na/b\nc/\nc\nd/e.txt\nd/e2/f.txt");
    expect(renderTreeText(conflict.root, { rootName: "." })).toBe(
      [".", "├── c/", "├── d/", "│   ├── e2/", "│   │   └── f.txt", "│   └── e.txt", "└── a"].join("\n"),
    );
    expect(conflict.skipped).toBe(2);
    expect(() => buildDirectoryTree("a/b/c/d/e", { maxNodes: 2 })).toThrow("toolarge");
    const spaced = buildDirectoryTree("./src/./a.ts");
    expect(treeToPaths(spaced.root)).toEqual(["src/", "src/a.ts"]);
  });
});

describe("SSE parser", () => {
  it("parses events, comments, multi-line data, retry and persistent id", () => {
    const raw = [
      ": 心跳",
      "retry: 3000",
      "id: 1",
      "event: message",
      "data: hello",
      "",
      "id: 2",
      "data: line1",
      "data: line2",
      "",
      ": only comment",
      "",
      "data: tail-without-blank",
    ].join("\n");
    const result = parseSseStream(raw);
    expect(result.events).toEqual([
      { event: "message", data: "hello", id: "1", retry: 3000, comments: ["心跳"] },
      { event: "message", data: "line1\nline2", id: "2", retry: null, comments: [] },
    ]);
    expect(result.comments).toEqual(["心跳", "only comment"]);
    expect(result.incomplete).toBe(true);
    expect(result.pending?.data).toEqual([]);
    expect(result.pending?.partialLine).toBe("data: tail-without-blank");
    expect(result.pending?.id).toBe("2");
  });

  it("supports incremental chunks, CRLF boundaries and ignores invalid fields", () => {
    const parser = createSseParser();
    expect(parser.push("data: he")).toEqual([]);
    expect(parser.push("llo\r")).toEqual([]);
    expect(parser.push("\n\r\n")).toEqual([{ event: "message", data: "hello", id: "", retry: null, comments: [] }]);
    expect(
      parser.push("event: update\nretry: abc\nid: bad\u0000id\ndata: x\nretry: 1500\nid:\n\n"),
    ).toEqual([{ event: "update", data: "x", id: "", retry: 1500, comments: [] }]);
    // id 设置为空串后后续事件保持空 id
    expect(parser.push("data: y\n\n")).toEqual([{ event: "message", data: "y", id: "", retry: null, comments: [] }]);

    const cr = parseSseStream("data: a\rdata: b\r\rdata: c\r\n\r\n");
    expect(cr.events.map((item) => item.data)).toEqual(["a\nb", "c"]);
    expect(cr.incomplete).toBe(false);
    parser.flush();
    expect(parser.pending()).toBeNull();
  });

  it("formats events in wire format and round-trips", () => {
    const wire = formatSseEvent({
      event: "notice",
      id: "42",
      retry: 2000,
      comments: ["note"],
      data: "first\nsecond",
    });
    expect(wire).toBe(": note\nevent: notice\nid: 42\nretry: 2000\ndata: first\ndata: second\n\n");
    const parsed = parseSseStream(wire);
    expect(parsed.events).toEqual([
      { event: "notice", data: "first\nsecond", id: "42", retry: 2000, comments: ["note"] },
    ]);
    const plain = formatSseEvent({ data: "just data" });
    expect(plain).toBe("data: just data\n\n");
    expect(parseSseStream(plain).events[0]).toEqual({ event: "message", data: "just data", id: "", retry: null, comments: [] });
  });
});
