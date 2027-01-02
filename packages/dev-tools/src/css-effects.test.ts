import { describe, expect, it } from "vitest";
import { buildCssEffect, CSS_EFFECT_KINDS } from "./css-effects";

describe("buildCssEffect", () => {
  it("玻璃拟态按参数生成 rgba 与 backdrop-filter", () => {
    const r = buildCssEffect({ kind: "glass", color: "#5b8cff", radius: 20, blur: 12, opacity: 0.3 });
    expect(r.color).toBe("#5b8cff");
    expect(r.css).toContain(".effect-glass {");
    expect(r.css).toContain("rgba(91, 140, 255, 0.3)");
    expect(r.css).toContain("backdrop-filter: blur(12px) saturate(160%);");
    expect(r.css).toContain("-webkit-backdrop-filter: blur(12px) saturate(160%);");
    expect(r.style.borderRadius).toBe("20px");
    expect(r.style.backdropFilter).toBe("blur(12px) saturate(160%)");
    expect(r.stageStyle.background).toContain("linear-gradient");
  });

  it("新拟态生成明暗双阴影并按强度变化", () => {
    const r = buildCssEffect({ kind: "neumorph", color: "#e6e9f0", distance: 10, intensity: 1, radius: 16 });
    expect(r.css).toContain("box-shadow: 10px 10px 20px");
    expect(r.css).toContain("-10px -10px 20px");
    expect(r.css).toContain("border-radius: 16px;");
    const strong = buildCssEffect({ kind: "neumorph", color: "#e6e9f0", distance: 10, intensity: 2 });
    expect(strong.css).not.toBe(r.css);
    expect(strong.style.background).toBe("#e6e9f0");
  });

  it("霓虹文字生成四层 text-shadow 并受强度影响", () => {
    const r = buildCssEffect({ kind: "neon", color: "#22d3ee", blur: 8, intensity: 1 });
    expect(r.css).toContain(".effect-neon {");
    expect(r.style.textShadow).toBe(
      "0 0 8px #22d3ee, 0 0 16px #22d3ee, 0 0 32px #22d3ee, 0 0 64px #22d3ee"
    );
    const strong = buildCssEffect({ kind: "neon", color: "#22d3ee", blur: 8, intensity: 2 });
    expect(strong.style.textShadow).toContain("0 0 16px #22d3ee");
    expect(strong.style.textShadow).toContain("0 0 128px #22d3ee");
  });

  it("3D 卡片包含透视与旋转", () => {
    const r = buildCssEffect({ kind: "card3d", color: "#6366f1", angle: 20, distance: 900, radius: 24 });
    expect(r.style.transform).toBe("perspective(900px) rotateY(20deg) rotateX(-10deg)");
    expect(r.css).toContain("transition: transform 0.3s ease;");
    expect(r.css).toContain("linear-gradient(135deg, #6366f1 0%");
    expect(r.css).toContain("border-radius: 24px;");
  });

  it("参数越界被限制、非法颜色回退默认色", () => {
    const r = buildCssEffect({ kind: "glass", color: "not-a-color", radius: 999, blur: -5, opacity: 3 });
    expect(r.color).toBe("#5b8cff");
    expect(r.css).toContain("border-radius: 80px;");
    expect(r.css).toContain("blur(0px)");
    expect(r.css).toContain("rgba(91, 140, 255, 0.9)");
    const short = buildCssEffect({ kind: "neon", color: "#abc" });
    expect(short.color).toBe("#aabbcc");
  });

  it("NaN 参数使用默认值且覆盖四种效果", () => {
    for (const kind of CSS_EFFECT_KINDS) {
      const r = buildCssEffect({ kind, radius: Number.NaN, distance: Number.NaN, blur: Number.NaN });
      expect(r.css.startsWith(`.effect-${kind} {`)).toBe(true);
      expect(r.css.endsWith("}")).toBe(true);
      expect(r.style).toBeTruthy();
    }
  });
});
