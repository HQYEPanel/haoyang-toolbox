/**
 * 基坑降水与井流实验室：潜水完整井稳定流 Dupuit 公式，单井与基坑等效大井两种模式。
 * 影响半径采用库萨金经验式，输出总涌水量、单井流量、降水漏斗剖面、
 * 指定观测距离处降深与涌水量–降深曲线。
 */

export const DEWATER_MODES = ["single", "pit"] as const;
export type DewaterMode = (typeof DEWATER_MODES)[number];

export interface DewateringInput {
  mode: DewaterMode;
  /** 潜水含水层厚度 H（m） */
  aquiferThicknessM: number;
  /** 渗透系数 k（m/d） */
  permeabilityMPerDay: number;
  /** 设计降深 s（m）：单井为井内降深，基坑为坑内降深 */
  drawdownM: number;
  /** 井半径 rw（m） */
  wellRadiusM: number;
  /** 基坑面积 A（m²），仅基坑模式使用 */
  areaM2: number;
  /** 降水井数量 n，仅基坑模式使用 */
  wellCount: number;
  /** 观测点距井轴或基坑中心距离 r（m） */
  obsDistanceM: number;
}

export interface DewateringResult {
  input: DewateringInput;
  /** 单井模式为井半径，基坑模式为等效大井半径 r0（m） */
  radiusM: number;
  influenceRadiusM: number;
  totalQ: number;
  singleQ: number | null;
  headAtRadiusM: number;
  drawdownAtObs: number;
  profile: { r: number; h: number; s: number }[];
  qCurve: { s: number; q: number }[];
}

function validateDewatering(input: DewateringInput): void {
  if (!(DEWATER_MODES as readonly string[]).includes(input.mode)) throw new Error("input");
  const nums = [
    input.aquiferThicknessM,
    input.permeabilityMPerDay,
    input.drawdownM,
    input.wellRadiusM,
    input.areaM2,
    input.wellCount,
    input.obsDistanceM,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.aquiferThicknessM < 3 || input.aquiferThicknessM > 100) throw new Error("input");
  if (input.permeabilityMPerDay < 0.001 || input.permeabilityMPerDay > 500) throw new Error("input");
  if (input.drawdownM < 0.1 || input.drawdownM > input.aquiferThicknessM * 0.92) throw new Error("input");
  if (input.wellRadiusM < 0.02 || input.wellRadiusM > 3) throw new Error("input");
  if (input.areaM2 < 4 || input.areaM2 > 1e6) throw new Error("input");
  if (!Number.isInteger(input.wellCount) || input.wellCount < 1 || input.wellCount > 100) throw new Error("input");
  if (input.obsDistanceM < 0.1 || input.obsDistanceM > 5000) throw new Error("input");
}

function profileFor(
  h: number,
  k: number,
  bigQ: number,
  rStart: number,
  rEnd: number,
  count: number,
): { r: number; h: number; s: number }[] {
  const out: { r: number; h: number; s: number }[] = [];
  const l0 = Math.log(rStart);
  const l1 = Math.log(rEnd);
  for (let i = 0; i < count; i += 1) {
    const r = Math.exp(l0 + ((l1 - l0) * i) / (count - 1));
    const under = h * h - (bigQ / (Math.PI * k)) * Math.log(rEnd / r);
    const level = Math.sqrt(Math.max(0, under));
    out.push({ r, h: level, s: h - level });
  }
  return out;
}

/** 求解单井或基坑降水的水位与涌水量。 */
export function solveDewatering(input: DewateringInput): DewateringResult {
  validateDewatering(input);
  const h = input.aquiferThicknessM;
  const k = input.permeabilityMPerDay;
  const s = input.drawdownM;
  const hw = h - s;
  const delta = h * h - hw * hw;
  if (input.mode === "single") {
    const rw = input.wellRadiusM;
    const r0 = rw;
    const influence = Math.max(rw * 2, 2 * s * Math.sqrt(k * h) + rw);
    const q = (Math.PI * k * delta) / Math.log(influence / rw);
    const profile = profileFor(h, k, q, rw, influence, 61);
    let drawdownAtObs = 0;
    if (input.obsDistanceM <= rw) drawdownAtObs = s;
    else if (input.obsDistanceM < influence) {
      const under = h * h - (q / (Math.PI * k)) * Math.log(influence / input.obsDistanceM);
      drawdownAtObs = h - Math.sqrt(Math.max(0, under));
    }
    const qCurve: { s: number; q: number }[] = [];
    for (let i = 1; i <= 50; i += 1) {
      const si = (s * 1.6 * i) / 50;
      const ss = Math.min(si, h * 0.92);
      const hi = h - ss;
      const r = Math.max(rw * 2, 2 * ss * Math.sqrt(k * h) + rw);
      qCurve.push({ s: ss, q: (Math.PI * k * (h * h - hi * hi)) / Math.log(r / rw) });
    }
    return {
      input,
      radiusM: r0,
      influenceRadiusM: influence,
      totalQ: q,
      singleQ: null,
      headAtRadiusM: hw,
      drawdownAtObs,
      profile,
      qCurve,
    };
  }
  const r0 = Math.sqrt(input.areaM2 / Math.PI);
  const influence = Math.max(r0 * 2, 2 * s * Math.sqrt(k * h) + r0);
  const q = (Math.PI * k * delta) / Math.log(influence / r0);
  const profile = profileFor(h, k, q, r0, influence, 61);
  let drawdownAtObs: number;
  if (input.obsDistanceM <= r0) drawdownAtObs = s;
  else if (input.obsDistanceM >= influence) drawdownAtObs = 0;
  else {
    const under = h * h - (q / (Math.PI * k)) * Math.log(influence / input.obsDistanceM);
    drawdownAtObs = h - Math.sqrt(Math.max(0, under));
  }
  const qCurve: { s: number; q: number }[] = [];
  for (let i = 1; i <= 50; i += 1) {
    const ss = Math.min((s * 1.6 * i) / 50, h * 0.92);
    const hi = h - ss;
    const r = Math.max(r0 * 2, 2 * ss * Math.sqrt(k * h) + r0);
    qCurve.push({ s: ss, q: (Math.PI * k * (h * h - hi * hi)) / Math.log(r / r0) });
  }
  return {
    input,
    radiusM: r0,
    influenceRadiusM: influence,
    totalQ: q,
    singleQ: q / input.wellCount,
    headAtRadiusM: hw,
    drawdownAtObs,
    profile,
    qCurve,
  };
}
