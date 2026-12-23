/** HEX / RGB / HSL 颜色换算。 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface HexColor extends Rgb {
  /** 规范化的 #rrggbb 小写形式 */
  hex: string;
}

function clampByte(n: number): number {
  return Math.min(255, Math.max(0, Math.round(n)));
}

/** 解析 #rgb / #rrggbb（# 可省略）；非法返回 null。 */
export function parseHexColor(hex: string): HexColor | null {
  const raw = hex.replace("#", "").trim();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
    hex: `#${full.toLowerCase()}`,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((n) => clampByte(n).toString(16).padStart(2, "0")).join("")}`;
}

/** 返回 h ∈ [0, 360)、s ∈ [0, 1]、l ∈ [0, 1]。 */
export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const nr = r / 255;
  const ng = g / 255;
  const nb = b / 255;
  const max = Math.max(nr, ng, nb);
  const min = Math.min(nr, ng, nb);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === nr) h = (ng - nb) / d + (ng < nb ? 6 : 0);
  else if (max === ng) h = (nb - nr) / d + 2;
  else h = (nr - ng) / d + 4;
  return { h: h * 60, s, l };
}

function hueToRgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

/** HSL（h 度、s / l 为 0–1）→ #rrggbb。 */
export function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  if (s === 0) {
    const v = clampByte(l * 255);
    return rgbToHex(v, v, v);
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = hh / 360;
  return rgbToHex(
    clampByte(hueToRgb(p, q, hk + 1 / 3) * 255),
    clampByte(hueToRgb(p, q, hk) * 255),
    clampByte(hueToRgb(p, q, hk - 1 / 3) * 255),
  );
}

export interface ColorHarmony {
  base: string;
  complementary: string;
  analogous: [string, string];
  triadic: [string, string];
  split: [string, string];
}

/** 由主色计算互补色、邻近色（±30°）、三角配色（±120°）与分裂互补（±150°）；非法 HEX 抛 "invalid"。 */
export function colorHarmony(hex: string): ColorHarmony {
  const rgb = parseHexColor(hex);
  if (!rgb) throw new Error("invalid");
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const at = (delta: number) => hslToHex(hsl.h + delta, hsl.s, hsl.l);
  return {
    base: rgb.hex,
    complementary: at(180),
    analogous: [at(-30), at(30)],
    triadic: [at(120), at(240)],
    split: [at(150), at(210)],
  };
}
