import { describe, expect, it } from "vitest";
import {
  SCREEN_PATTERNS,
  SHORTCUT_CATEGORIES,
  WIN_SHORTCUTS,
  calcCps,
  clipboardSnippet,
  clipboardTextStats,
  createMoveTracker,
  doubleClickGap,
  mouseButtonName,
  patternBackground,
  pickClipboardKind,
  searchShortcuts,
  shortcutKeyTokens,
  stepPattern,
} from "./index";

describe("mouse test helpers", () => {
  it("maps buttons, computes CPS and double click gaps", () => {
    expect([0, 1, 2, 3, 4, 9].map(mouseButtonName)).toEqual(["left", "middle", "right", "back", "forward", "other"]);
    expect(calcCps(10, 5000)).toBe(2);
    expect(calcCps(3, 2000)).toBe(1.5);
    expect(calcCps(0, 1000)).toBe(0);
    expect(calcCps(5, 0)).toBe(0);
    expect(calcCps(Number.NaN, 1000)).toBe(0);
    expect(doubleClickGap(null, 100)).toBeNull();
    expect(doubleClickGap(100, 250)).toBe(150);
    expect(doubleClickGap(100, 900)).toBeNull();
    expect(doubleClickGap(500, 100)).toBeNull();
  });

  it("tracks movement distance and speed", () => {
    const tracker = createMoveTracker();
    expect(tracker.add(0, 0, 0)).toEqual({ moves: 1, distance: 0, maxSpeed: 0, avgSpeed: 0 });
    expect(tracker.add(30, 40, 100)).toEqual({ moves: 2, distance: 50, maxSpeed: 500, avgSpeed: 500 });
    const snap = tracker.add(30, 40, 300);
    expect(snap.moves).toBe(3);
    expect(snap.distance).toBe(50);
    expect(snap.maxSpeed).toBe(500);
    expect(snap.avgSpeed).toBe(166.7);
    expect(tracker.add(Number.NaN, 0, 400).moves).toBe(3);
    tracker.reset();
    expect(tracker.snapshot()).toEqual({ moves: 0, distance: 0, maxSpeed: 0, avgSpeed: 0 });
  });
});

describe("screen test patterns", () => {
  it("provides backgrounds and cycles patterns with wrap-around", () => {
    expect(SCREEN_PATTERNS).toHaveLength(9);
    expect(patternBackground("red")).toBe("#ff0000");
    expect(patternBackground("gradient")).toContain("linear-gradient");
    expect(patternBackground("grid")).toContain("linear-gradient");
    expect(stepPattern("red")).toBe("green");
    expect(stepPattern("red", -1)).toBe("cross");
    expect(stepPattern("cross", 1)).toBe("red");
    expect(stepPattern("cross", 9)).toBe("cross");
    expect(stepPattern("unknown" as never)).toBe("green");
  });
});

describe("clipboard helpers", () => {
  it("computes text stats, snippets and chooses item kind", () => {
    expect(clipboardTextStats("")).toEqual({ chars: 0, charsNoSpace: 0, lines: 0, words: 0, bytes: 0 });
    expect(clipboardTextStats("hello world")).toEqual({ chars: 11, charsNoSpace: 10, lines: 1, words: 2, bytes: 11 });
    const cjk = clipboardTextStats("你好\n世界");
    expect(cjk).toMatchObject({ chars: 5, charsNoSpace: 4, lines: 2, bytes: 13 });
    expect(clipboardSnippet("  hello   world  ", 8)).toBe("hello wo…");
    expect(clipboardSnippet("short", 10)).toBe("short");
    expect(clipboardSnippet("abc", 0)).toBe("");
    expect(pickClipboardKind(["text/plain", "image/png"])).toBe("text");
    expect(pickClipboardKind(["image/png"])).toBe("image");
    expect(pickClipboardKind(["text/html"])).toBe("none");
  });
});

describe("Windows shortcuts data", () => {
  it("has searchable categorized shortcuts with unique ids", () => {
    expect(WIN_SHORTCUTS.length).toBeGreaterThanOrEqual(70);
    expect(new Set(WIN_SHORTCUTS.map((item) => item.id)).size).toBe(WIN_SHORTCUTS.length);
    for (const category of SHORTCUT_CATEGORIES) {
      expect(WIN_SHORTCUTS.some((item) => item.category === category)).toBe(true);
    }
    expect(WIN_SHORTCUTS.every((item) => item.keys && item.zh && item.en)).toBe(true);
    expect(shortcutKeyTokens("Ctrl + Shift + N")).toEqual(["Ctrl", "Shift", "N"]);
    expect(searchShortcuts("复制").some((item) => item.id === "copy")).toBe(true);
    expect(searchShortcuts("win+e").map((item) => item.id)).toEqual(["open-explorer"]);
    expect(searchShortcuts("截图").length).toBeGreaterThanOrEqual(3);
    expect(searchShortcuts("", "screenshot")).toHaveLength(6);
    expect(searchShortcuts("", "browser").every((item) => item.category === "browser")).toBe(true);
    expect(searchShortcuts("zzzz-no-such")).toEqual([]);
  });
});
