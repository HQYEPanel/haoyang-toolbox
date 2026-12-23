import { describe, expect, it } from "vitest";
import {
  easeOutCubic,
  fillBrown,
  fillPink,
  fillWhite,
  formatStopwatch,
  NOISE_KINDS,
  splitNameLines,
  typingScore,
  WHEEL_COLORS,
  wheelIndex,
} from "./life-fun";

describe("noise fills", () => {
  it("fills buffers within -1..1 and does not leave zeros", () => {
    expect(NOISE_KINDS).toEqual(["white", "pink", "brown", "rain", "fan"]);
    for (const fill of [fillWhite, fillPink, fillBrown]) {
      const buf = new Float32Array(2048);
      fill(buf);
      expect(buf.every((v) => Number.isFinite(v) && v >= -1 && v <= 1)).toBe(true);
      expect(buf.some((v) => v !== 0)).toBe(true);
    }
  });
});

describe("typingScore", () => {
  it("computes cpm, wpm and accuracy", () => {
    expect(typingScore("hello world", "hello", 1250)).toEqual({ cpm: 240, wpm: 48, acc: 100, done: false });
    const done = typingScore("ab", "ab", 1000);
    expect(done).toEqual({ cpm: 120, wpm: 24, acc: 100, done: true });
  });

  it("counts mismatches, floors duration at 250ms, and handles empty typing", () => {
    const wrong = typingScore("abcd", "abxd", 1000);
    expect(wrong.acc).toBe(75);
    expect(wrong.done).toBe(false);
    expect(typingScore("a", "", 0)).toEqual({ cpm: 0, wpm: 0, acc: 100, done: false });
    expect(typingScore("ab", "ab", 10).cpm).toBe(480);
  });
});

describe("wheel helpers", () => {
  it("maps rotations to sector indexes", () => {
    expect(WHEEL_COLORS).toHaveLength(6);
    expect(wheelIndex(0, 4)).toBe(0);
    expect(wheelIndex(360 * 6 + 270, 4)).toBe(1);
    expect(wheelIndex(90, 4)).toBe(3);
    expect(wheelIndex(-90, 4)).toBe(1);
    expect(wheelIndex(10, 0)).toBe(0);
  });

  it("eases out cubic and splits name lines", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 10);
    expect(easeOutCubic(-1)).toBe(0);
    expect(splitNameLines(" a \n\n b \r\n c ")).toEqual(["a", "b", "c"]);
  });
});

describe("formatStopwatch", () => {
  it("formats centiseconds with optional hours", () => {
    expect(formatStopwatch(65432)).toBe("01:05.43");
    expect(formatStopwatch(3723456)).toBe("1:02:03.45");
    expect(formatStopwatch(0)).toBe("00:00.00");
    expect(formatStopwatch(-50)).toBe("00:00.00");
  });
});
