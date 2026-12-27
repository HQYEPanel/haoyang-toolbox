/**
 * 单自由度结构地震反应谱实验室：合成地震动激励下的 Newmark 平均加速度法时程分析。
 * 地面运动由特征周期、持时与峰值加速度按确定性合成波形生成并归一化到目标 PGA。
 */

export const RESPONSE_PERIOD_MIN = 0.05;
export const RESPONSE_PERIOD_MAX = 4;
export const RESPONSE_POINTS_MIN = 31;
export const RESPONSE_POINTS_MAX = 201;

const G0 = 9.80665;

export interface ResponseInput {
  /** 设计地面峰值加速度（g），0.02–2 */
  pgaG: number;
  /** 结构阻尼比，0.005–0.5 */
  dampingRatio: number;
  /** 场地特征周期（s），0.1–2 */
  sitePeriodS: number;
  /** 地震动持时（s），5–60 */
  durationS: number;
  /** 目标结构自振周期（s），0.05–4 */
  structurePeriodS: number;
  /** 谱曲线周期点数，默认 81 */
  points?: number;
}

export interface ResponseSpectrumPoint {
  periodS: number;
  /** 谱位移 Sd（m） */
  sdM: number;
  /** 拟速度 Sv = ω·Sd（m/s） */
  svMs: number;
  /** 拟加速度 Sa = ω²·Sd（g） */
  saG: number;
  /** 绝对加速度峰值（g） */
  absAccG: number;
}

export interface ResponseHistoryPoint {
  timeS: number;
  uM: number;
  groundAccG: number;
  absAccG: number;
}

export interface ResponseResult {
  pgaG: number;
  pgvMs: number;
  pgdM: number;
  dampingRatio: number;
  sitePeriodS: number;
  durationS: number;
  spectrum: ResponseSpectrumPoint[];
  /** 反应谱峰值点 */
  peak: { periodS: number; saG: number; svMs: number; sdM: number };
  /** 目标结构周期处的精确谱值 */
  structure: { periodS: number; sdM: number; svMs: number; saG: number; absAccG: number };
  history: ResponseHistoryPoint[];
  /** 合成波形的归一化系数（不含 g） */
  scale: number;
}

function validateInput(input: ResponseInput): void {
  const vals = [
    input.pgaG,
    input.dampingRatio,
    input.sitePeriodS,
    input.durationS,
    input.structurePeriodS,
  ];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.pgaG < 0.02 || input.pgaG > 2) throw new Error("input");
  if (input.dampingRatio < 0.005 || input.dampingRatio > 0.5) throw new Error("input");
  if (input.sitePeriodS < 0.1 || input.sitePeriodS > 2) throw new Error("input");
  if (input.durationS < 5 || input.durationS > 60) throw new Error("input");
  if (
    input.structurePeriodS < RESPONSE_PERIOD_MIN ||
    input.structurePeriodS > RESPONSE_PERIOD_MAX
  ) {
    throw new Error("input");
  }
  const points = input.points ?? 81;
  if (!Number.isInteger(points) || points < RESPONSE_POINTS_MIN || points > RESPONSE_POINTS_MAX) {
    throw new Error("input");
  }
}

/** 未归一化的合成地面运动波形（包络调制的多频叠加）。 */
function rawGround(t: number, sitePeriodS: number, durationS: number): number {
  const omega0 = (2 * Math.PI) / sitePeriodS;
  const env = (1 - Math.exp(-t / 0.35)) * Math.exp(-t / (0.38 * durationS));
  return (
    env *
    (Math.sin(omega0 * t) +
      0.55 * Math.sin(1.73 * omega0 * t + 0.7) +
      0.3 * Math.sin(3.1 * omega0 * t + 1.3))
  );
}

function normalizationScale(input: ResponseInput): number {
  const step = 0.001;
  const n = Math.round(input.durationS / step);
  let maxAbs = 0;
  for (let i = 0; i <= n; i += 1) {
    const v = Math.abs(rawGround(i * step, input.sitePeriodS, input.durationS));
    if (v > maxAbs) maxAbs = v;
  }
  if (maxAbs < 1e-12) throw new Error("input");
  return input.pgaG / maxAbs;
}

interface PeakSet {
  sd: number;
  svp: number;
  sap: number;
  absAcc: number;
}

/** 用 Newmark 平均加速度法（γ=1/2, β=1/4）求解单自由度体系峰值响应。 */
function integrateSdof(
  omega: number,
  zeta: number,
  agAt: (t: number) => number,
  durationS: number,
  dtTarget: number,
  record?: ResponseHistoryPoint[],
  recordStride = 10,
): PeakSet {
  const steps = Math.max(200, Math.ceil(durationS / dtTarget));
  const dt = durationS / steps;
  const c = 2 * zeta * omega;
  const k = omega * omega;
  const beta = 0.25;
  const gamma = 0.5;
  const kEff = k + (gamma / (beta * dt)) * c + 1 / (beta * dt * dt);
  let u = 0;
  let v = 0;
  const ag0 = agAt(0);
  let a = -ag0 - c * v - k * u;
  let maxU = 0;
  let maxV = 0;
  let maxA = 0;
  if (record) {
    record.push({ timeS: 0, uM: 0, groundAccG: ag0 / G0, absAccG: Math.abs(a + ag0) / G0 });
  }
  for (let step = 1; step <= steps; step += 1) {
    const t = step * dt;
    const ag = agAt(t);
    const pNext = -ag;
    const pEff =
      pNext +
      (1 / (beta * dt * dt)) * u +
      (1 / (beta * dt)) * v +
      (1 / (2 * beta) - 1) * a +
      c *
        ((gamma / (beta * dt)) * u +
          (gamma / beta - 1) * v +
          dt * (gamma / (2 * beta) - 1) * a);
    const uNext = pEff / kEff;
    const vNext =
      (gamma / (beta * dt)) * (uNext - u) +
      (1 - gamma / beta) * v +
      dt * (1 - gamma / (2 * beta)) * a;
    const aNext =
      (1 / (beta * dt * dt)) * (uNext - u) - (1 / (beta * dt)) * v - (1 / (2 * beta) - 1) * a;
    u = uNext;
    v = vNext;
    a = aNext;
    const absU = Math.abs(u);
    const absV = Math.abs(v);
    const absA = Math.abs(a + ag);
    if (absU > maxU) maxU = absU;
    if (absV > maxV) maxV = absV;
    if (absA > maxA) maxA = absA;
    if (record && (step % recordStride === 0 || step === steps)) {
      record.push({ timeS: t, uM: u, groundAccG: ag / G0, absAccG: absA / G0 });
    }
  }
  return { sd: maxU, svp: omega * maxU, sap: omega * omega * maxU, absAcc: maxA };
}

/** 求解单自由度体系地震反应谱、目标结构响应时程与地面运动峰值。 */
export function solveResponse(input: ResponseInput): ResponseResult {
  validateInput(input);
  const points = input.points ?? 81;
  const scale = normalizationScale(input);
  const agAt = (t: number): number =>
    rawGround(t, input.sitePeriodS, input.durationS) * scale * G0;

  // 地面运动速度与位移峰值（梯形积分）
  const gSteps = Math.round(input.durationS / 0.002);
  const gDt = input.durationS / gSteps;
  let agPrev = agAt(0);
  let vg = 0;
  let dg = 0;
  let maxVg = 0;
  let maxDg = 0;
  for (let i = 1; i <= gSteps; i += 1) {
    const ag = agAt(i * gDt);
    const vNext = vg + 0.5 * (agPrev + ag) * gDt;
    const dNext = dg + 0.5 * (vg + vNext) * gDt;
    agPrev = ag;
    vg = vNext;
    dg = dNext;
    if (Math.abs(vg) > maxVg) maxVg = Math.abs(vg);
    if (Math.abs(dg) > maxDg) maxDg = Math.abs(dg);
  }

  const spectrum: ResponseSpectrumPoint[] = [];
  let peakPoint: ResponseSpectrumPoint | null = null;
  for (let i = 0; i < points; i += 1) {
    const frac = points === 1 ? 0 : i / (points - 1);
    const period = RESPONSE_PERIOD_MIN * Math.pow(RESPONSE_PERIOD_MAX / RESPONSE_PERIOD_MIN, frac);
    const omega = (2 * Math.PI) / period;
    const dtTarget = Math.min(0.002, period / 40);
    const peaks = integrateSdof(omega, input.dampingRatio, agAt, input.durationS, dtTarget);
    const pt: ResponseSpectrumPoint = {
      periodS: period,
      sdM: peaks.sd,
      svMs: peaks.svp,
      saG: peaks.sap / G0,
      absAccG: peaks.absAcc / G0,
    };
    spectrum.push(pt);
    if (!peakPoint || pt.saG > peakPoint.saG) peakPoint = pt;
  }
  const peak = peakPoint ?? spectrum[0]!;

  const structureOmega = (2 * Math.PI) / input.structurePeriodS;
  const structureDt = Math.min(0.002, input.structurePeriodS / 40);
  const history: ResponseHistoryPoint[] = [];
  const stride = Math.max(1, Math.round(0.02 / structureDt));
  const structPeaks = integrateSdof(
    structureOmega,
    input.dampingRatio,
    agAt,
    input.durationS,
    structureDt,
    history,
    stride,
  );

  return {
    pgaG: input.pgaG,
    pgvMs: maxVg,
    pgdM: maxDg,
    dampingRatio: input.dampingRatio,
    sitePeriodS: input.sitePeriodS,
    durationS: input.durationS,
    spectrum,
    peak: { periodS: peak.periodS, saG: peak.saG, svMs: peak.svMs, sdM: peak.sdM },
    structure: {
      periodS: input.structurePeriodS,
      sdM: structPeaks.sd,
      svMs: structPeaks.svp,
      saG: structPeaks.sap / G0,
      absAccG: structPeaks.absAcc / G0,
    },
    history,
    scale,
  };
}
