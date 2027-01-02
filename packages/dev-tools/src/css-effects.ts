/**
 * CSS 视觉效果生成器（纯本地）：玻璃拟态、新拟态、霓虹文字与 3D 卡片。
 * 输入少量参数，输出可直接复制的 CSS 规则与预览用内联样式。
 */

export type CssEffectKind = "glass" | "neumorph" | "neon" | "card3d";

export interface CssEffectParams {
  kind: CssEffectKind;
  /** 主色（HEX，3 或 6 位）；非法时回退到该效果默认色 */
  color?: string;
  /** 圆角（px） */
  radius?: number;
  /** 偏移 / 透视距离（px）：新拟态为阴影偏移，3D 卡片为透视距离 */
  distance?: number;
  /** 模糊半径（px）：玻璃为背景模糊，霓虹为辉光基础半径 */
  blur?: number;
  /** 强度：新拟态阴影明暗程度 / 霓虹辉光倍数 */
  intensity?: number;
  /** 玻璃拟态主色不透明度（0–1） */
  opacity?: number;
  /** 3D 卡片旋转角（度，-60–60） */
  angle?: number;
}

export interface CssEffectResult {
  kind: CssEffectKind;
  /** 规范化后的主色（#rrggbb） */
  color: string;
  /** 生成的 CSS 规则（含 `.effect-xxx` 选择器） */
  css: string;
  /** 预览元素的内联样式（Vue :style 可直接绑定） */
  style: Record<string, string>;
  /** 预览舞台背景样式 */
  stageStyle: Record<string, string>;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

const DEFAULT_COLORS: Record<CssEffectKind, string> = {
  glass: "#5b8cff",
  neumorph: "#e6e9f0",
  neon: "#22d3ee",
  card3d: "#6366f1",
};

function clamp(value: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function parseHex(hex: string | undefined): Rgb | null {
  if (typeof hex !== "string") return null;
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
  };
}

function toHex({ r, g, b }: Rgb): string {
  return (
    "#" +
    [r, g, b]
      .map((n) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, "0"))
      .join("")
  );
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function rgba(rgb: Rgb, alpha: number): string {
  return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${round(alpha, 3)})`;
}

export function buildCssEffect(params: CssEffectParams): CssEffectResult {
  const kind = params.kind;
  if (!(kind in DEFAULT_COLORS)) throw new Error("unknown effect");
  const rgb = parseHex(params.color) ?? parseHex(DEFAULT_COLORS[kind])!;
  const color = toHex(rgb);
  const radius = clamp(params.radius, 0, 80, 18);

  if (kind === "glass") {
    const blur = clamp(params.blur, 0, 60, 16);
    const opacity = clamp(params.opacity, 0.02, 0.9, 0.22);
    const style: Record<string, string> = {
      width: "240px",
      height: "140px",
      borderRadius: `${round(radius)}px`,
      background: rgba(rgb, opacity),
      border: "1px solid rgba(255, 255, 255, 0.35)",
      boxShadow: "0 8px 32px rgba(0, 0, 0, 0.18)",
      backdropFilter: `blur(${round(blur)}px) saturate(160%)`,
      WebkitBackdropFilter: `blur(${round(blur)}px) saturate(160%)`,
    };
    const css = [
      ".effect-glass {",
      "  width: 240px;",
      "  height: 140px;",
      `  border-radius: ${round(radius)}px;`,
      `  background: ${style.background};`,
      `  border: ${style.border};`,
      `  box-shadow: ${style.boxShadow};`,
      `  backdrop-filter: ${style.backdropFilter};`,
      `  -webkit-backdrop-filter: ${style.backdropFilter};`,
      "}",
    ].join("\n");
    return {
      kind,
      color,
      css,
      style,
      stageStyle: {
        background: "linear-gradient(135deg, #ff9a9e 0%, #fad0c4 28%, #a18cd1 62%, #6dd5fa 100%)",
      },
    };
  }

  if (kind === "neumorph") {
    const distance = clamp(params.distance, 2, 40, 14);
    const intensity = clamp(params.intensity, 0.4, 2, 1);
    const light = toHex(mix(rgb, { r: 255, g: 255, b: 255 }, clamp(0.5 * intensity, 0.1, 0.92, 0.5)));
    const dark = toHex(mix(rgb, { r: 0, g: 0, b: 0 }, clamp(0.18 * intensity, 0.05, 0.55, 0.18)));
    const shadow = `${round(distance)}px ${round(distance)}px ${round(distance * 2)}px ${light}, -${round(distance)}px -${round(distance)}px ${round(distance * 2)}px ${dark}`;
    const style: Record<string, string> = {
      width: "200px",
      height: "120px",
      borderRadius: `${round(radius)}px`,
      background: color,
      boxShadow: shadow,
    };
    const css = [
      ".effect-neumorph {",
      "  width: 200px;",
      "  height: 120px;",
      `  border-radius: ${round(radius)}px;`,
      `  background: ${color};`,
      `  box-shadow: ${shadow};`,
      "}",
    ].join("\n");
    return { kind, color, css, style, stageStyle: { background: toHex(mix(rgb, { r: 255, g: 255, b: 255 }, 0.35)) } };
  }

  if (kind === "neon") {
    const base = clamp(params.blur, 1, 30, 8);
    const intensity = clamp(params.intensity, 0.4, 2.5, 1);
    const glow = round(base * intensity);
    const shadow = [1, 2, 4, 8]
      .map((factor) => `0 0 ${round(glow * factor)}px ${color}`)
      .join(", ");
    const style: Record<string, string> = {
      fontSize: "36px",
      fontWeight: "800",
      letterSpacing: "0.08em",
      color: "#f8fbff",
      textShadow: shadow,
    };
    const css = [
      ".effect-neon {",
      `  font-size: 36px;`,
      `  font-weight: 800;`,
      `  letter-spacing: 0.08em;`,
      `  color: #f8fbff;`,
      `  text-shadow: ${shadow};`,
      "}",
    ].join("\n");
    return { kind, color, css, style, stageStyle: { background: "#0b1020" } };
  }

  // card3d
  const distance = clamp(params.distance, 300, 2000, 800);
  const angle = clamp(params.angle, -60, 60, 18);
  const lightStop = toHex(mix(rgb, { r: 255, g: 255, b: 255 }, 0.35));
  const darkStop = toHex(mix(rgb, { r: 0, g: 0, b: 0 }, 0.28));
  const gradient = `linear-gradient(135deg, ${color} 0%, ${lightStop} 55%, ${darkStop} 100%)`;
  const transform = `perspective(${round(distance)}px) rotateY(${round(angle)}deg) rotateX(${round(-angle * 0.5)}deg)`;
  const style: Record<string, string> = {
    width: "220px",
    height: "140px",
    borderRadius: `${round(radius)}px`,
    background: gradient,
    boxShadow: "0 18px 40px rgba(0, 0, 0, 0.35)",
    transform,
  };
  const css = [
    ".effect-card3d {",
    "  width: 220px;",
    "  height: 140px;",
    `  border-radius: ${round(radius)}px;`,
    `  background: ${gradient};`,
    "  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);",
    `  transform: ${transform};`,
    "  transition: transform 0.3s ease;",
    "}",
  ].join("\n");
  return {
    kind,
    color,
    css,
    style,
    stageStyle: { background: "radial-gradient(circle at 50% 40%, #1e2440 0%, #0b0e18 70%)" },
  };
}

export const CSS_EFFECT_KINDS: CssEffectKind[] = ["glass", "neumorph", "neon", "card3d"];
