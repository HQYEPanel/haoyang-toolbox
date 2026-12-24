/** 屏幕测试图案（纯函数）：坏点 / 色彩 / 灰阶 / 网格 / 棋盘格等全屏测试背景与切换。 */

export type ScreenPatternId = "red" | "green" | "blue" | "white" | "black" | "gradient" | "checker" | "grid" | "cross";

export interface ScreenPattern {
  id: ScreenPatternId;
  /** 缩略图与全屏共用的 CSS background 值 */
  background: string;
  /** 切换顺序 */
  order: number;
}

const CHECKER_BG = "repeating-conic-gradient(#ffffff 0% 25%, #000000 0% 50%) 50% / 64px 64px";
const GRID_BG =
  "linear-gradient(#ffffff 1px, transparent 1px) 0 0 / 48px 48px, linear-gradient(90deg, #ffffff 1px, transparent 1px) 0 0 / 48px 48px, #000000";
const CROSS_BG =
  "linear-gradient(#ffffff, #ffffff) center / 2px 100% no-repeat, linear-gradient(#ffffff, #ffffff) center / 100% 2px no-repeat, #000000";

export const SCREEN_PATTERNS: ScreenPattern[] = [
  { id: "red", background: "#ff0000", order: 0 },
  { id: "green", background: "#00ff00", order: 1 },
  { id: "blue", background: "#0000ff", order: 2 },
  { id: "white", background: "#ffffff", order: 3 },
  { id: "black", background: "#000000", order: 4 },
  { id: "gradient", background: "linear-gradient(90deg, #000000 0%, #ffffff 100%)", order: 5 },
  { id: "checker", background: CHECKER_BG, order: 6 },
  { id: "grid", background: GRID_BG, order: 7 },
  { id: "cross", background: CROSS_BG, order: 8 },
];

const BY_ID = new Map<string, ScreenPattern>(SCREEN_PATTERNS.map((item) => [item.id, item]));

/** 取图案背景 CSS；未知 id 返回黑色。 */
export function patternBackground(id: ScreenPatternId): string {
  return BY_ID.get(id)?.background ?? "#000000";
}

/** 按顺序切换图案（delta 可正可负），循环回绕；未知 id 从第一个开始。 */
export function stepPattern(current: ScreenPatternId, delta = 1): ScreenPatternId {
  const index = SCREEN_PATTERNS.findIndex((item) => item.id === current);
  const base = index < 0 ? 0 : index;
  const len = SCREEN_PATTERNS.length;
  const next = ((base + delta) % len + len) % len;
  return SCREEN_PATTERNS[next]!.id;
}
