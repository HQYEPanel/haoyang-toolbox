/** 渐变背景：生成 CSS 与沿角度方向的两个端点，供预览与画布导出共用。 */

function clampAngle(angle: number): number {
  return Number.isFinite(angle) ? Math.round(angle) : 0;
}

/** 角度 + 起止色 → `linear-gradient(135deg, #a, #b)`。 */
export function gradientCss(angle: number, from: string, to: string): string {
  return `linear-gradient(${clampAngle(angle)}deg, ${from}, ${to})`;
}

export interface GradientPoints {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 把 CSS 角度（0° 向上、顺时针）换算成给定宽高画布上的渐变起止点。 */
export function gradientPoints(angle: number, width: number, height: number): GradientPoints {
  const rad = ((clampAngle(angle) - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const len = Math.hypot(width, height) / 2;
  return {
    x0: cx - Math.cos(rad) * len,
    y0: cy - Math.sin(rad) * len,
    x1: cx + Math.cos(rad) * len,
    y1: cy + Math.sin(rad) * len,
  };
}
