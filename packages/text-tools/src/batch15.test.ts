import { describe, expect, it } from "vitest";
import { EMOJI_ITEMS, filterEmoji } from "./emoji";
import { decodeMorse, encodeMorse } from "./morse";
import { renderBanner } from "./ascii";
import { generateArticle } from "./article";

describe("emoji", () => {
  it("ships the full static list and filters by Chinese or English keywords", () => {
    expect(EMOJI_ITEMS).toHaveLength(72);
    expect(filterEmoji("").length).toBe(72);
    expect(filterEmoji("笑").map((item) => item.char).join("")).toBe("😀😂🤣😊");
    expect(filterEmoji("heart").map((item) => item.char)).toContain("❤️");
    expect(filterEmoji("coffee").map((item) => item.char)).toEqual(["☕"]);
    expect(filterEmoji("zzz")).toEqual([]);
  });
});

describe("morse", () => {
  it("encodes letters, digits and punctuation", () => {
    expect(encodeMorse("SOS")).toBe("... --- ...");
    expect(encodeMorse("HELLO 2026")).toBe(".... . .-.. .-.. --- / ..--- ----- ..--- -....");
    expect(encodeMorse("a!b")).toBe(".- -.-.-- -...");
    expect(encodeMorse("")).toBe("");
  });

  it("decodes back and ignores unknown codes", () => {
    expect(decodeMorse(".... . .-.. .-.. --- / ..--- ----- ..--- -....")).toBe("HELLO 2026");
    expect(decodeMorse(encodeMorse("KEEP IT SIMPLE"))).toBe("KEEP IT SIMPLE");
    expect(decodeMorse("... --- ...   .-- --- .-. .-.. -..")).toBe("SOS WORLD");
    expect(decodeMorse("---...---")).toBe("");
  });
});

describe("renderBanner", () => {
  it("draws a 5x7 glyph grid with fill characters", () => {
    expect(renderBanner("HI")).toBe(
      [
        "#   #  ###",
        "#   #   #",
        "#   #   #",
        "#####   #",
        "#   #   #",
        "#   #   #",
        "#   #  ###",
      ].join("\n"),
    );
    expect(renderBanner("A", "█").split("\n")[0]).toContain("█");
    expect(renderBanner("?", "#").split("\n")[0]).toContain("#");
  });

  it("handles blank lines and wraps long input into blocks", () => {
    expect(renderBanner("")).toBe("");
    const wrapped = renderBanner("A".repeat(13));
    expect(wrapped.split("\n\n")).toHaveLength(2);
    expect(renderBanner("A\n\nB").split("\n\n")).toHaveLength(3);
  });
});

describe("generateArticle", () => {
  it("is deterministic with a seeded rand and fills the topic", () => {
    const zh = generateArticle("测试主题", 1, "zh-CN", () => 0.1);
    expect(zh.startsWith("关于「测试主题」，")).toBe(true);
    expect(zh.match(/「测试主题」/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
    const tw = generateArticle("测试主题", 1, "zh-TW", () => 0.1);
    expect(tw.startsWith("關於「測試主題」，")).toBe(true);
    const en = generateArticle("launch", 1, "en-US", () => 0.1);
    expect(en.startsWith("On launch, ")).toBe(true);
  });

  it("clamps paragraph count and defaults empty topics", () => {
    expect(generateArticle("x", 0, "zh-CN", () => 0.1).split("\n\n")).toHaveLength(1);
    expect(generateArticle("x", 99, "zh-CN", () => 0.1).split("\n\n")).toHaveLength(8);
    expect(generateArticle("  ", 1, "zh-CN", () => 0.1)).toContain("「这件事」");
    expect(generateArticle("", 1, "en-US", () => 0.1)).toContain("this work");
  });
});
