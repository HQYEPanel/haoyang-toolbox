import { describe, expect, it } from "vitest";
import { gradientCss, gradientPoints } from "./gradient";
import { svgPlaceholder } from "./svg";
import { wrapByMeasure } from "./text-wrap";

describe("gradient", () => {
  it("builds CSS and rounds angles", () => {
    expect(gradientCss(135, "#16baaa", "#0f766e")).toBe("linear-gradient(135deg, #16baaa, #0f766e)");
    expect(gradientCss(179.6, "red", "blue")).toBe("linear-gradient(180deg, red, blue)");
    expect(gradientCss(Number.NaN, "red", "blue")).toBe("linear-gradient(0deg, red, blue)");
  });

  it("computes gradient endpoints for CSS angles", () => {
    const top = gradientPoints(0, 100, 100);
    expect(top.x0).toBeCloseTo(50, 6);
    expect(top.y0).toBeCloseTo(50 + Math.hypot(100, 100) / 2, 6);
    expect(top.y1).toBeCloseTo(50 - Math.hypot(100, 100) / 2, 6);
    const right = gradientPoints(90, 100, 100);
    expect(right.x0).toBeCloseTo(50 - Math.hypot(100, 100) / 2, 6);
    expect(right.y0).toBeCloseTo(50, 6);
    expect(right.x1).toBeCloseTo(50 + Math.hypot(100, 100) / 2, 6);
  });
});

describe("svgPlaceholder", () => {
  it("renders a self-contained SVG with escaped label and safe colors", () => {
    const svg = svgPlaceholder(320, 180, "#e8eee9", "#5b6560", "Hi <1>");
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">');
    expect(svg).toContain('fill="#e8eee9"');
    expect(svg).toContain('fill="#5b6560"');
    expect(svg).toContain("Hi &lt;1&gt;");
    expect(svg).toContain('font-size="23"');
  });

  it("falls back for invalid colors and clamps dimensions", () => {
    const fallback = svgPlaceholder(0, Number.NaN, "not-a-color", "rgb(0,0,0)", "");
    expect(fallback).toContain('width="320" height="180"');
    expect(fallback).toContain('fill="#e8eee9"');
    expect(fallback).toContain("320×180");
    const clamped = svgPlaceholder(99999, 4, "#fff", "#000", "");
    expect(clamped).toContain('width="2000" height="16"');
  });
});

describe("wrapByMeasure", () => {
  it("breaks lines by measured width and keeps explicit newlines", () => {
    const measure = (text: string) => text.length * 10;
    expect(wrapByMeasure(measure, "abcdef\ngh", 30)).toEqual(["abc", "def", "gh"]);
    expect(wrapByMeasure(measure, "a\n\nb", 30)).toEqual(["a", "", "b"]);
    expect(wrapByMeasure(measure, "", 30)).toEqual([""]);
  });
});
