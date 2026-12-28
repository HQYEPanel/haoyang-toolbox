/**
 * 根轨迹与超前/滞后校正实验室。
 * 未校正对象 G0(s) = K / [s(s+a)(s+b)]，串联校正网络 C(s) = Kc(s+z)/(s+p)。
 * 计算：根轨迹（Cardano 三次求根扫描）、分离点、虚轴穿越、渐近线、
 * 校正前后相位裕度/增益裕度（对数频率扫描）、闭环极点（Durand–Kerner）、
 * 闭环阶跃响应（可控标准型 + RK4）。
 */

export interface RootLocusInput {
  /** 未校正回路增益 K */
  plantGainK: number;
  /** 对象非零极点 a（1/s） */
  poleA: number;
  /** 对象非零极点 b（1/s） */
  poleB: number;
  /** 校正网络零点 z（1/s） */
  compZero: number;
  /** 校正网络极点 p（1/s） */
  compPole: number;
  /** 校正网络增益 Kc */
  compGainKc: number;
}

export interface ComplexPoint {
  re: number;
  im: number;
}

export interface LocusSample {
  k: number;
  roots: ComplexPoint[];
}

export interface LoopMargins {
  /** 相位穿越频率（rad/s），null 表示幅值始终不降到 0 dB */
  wc: number | null;
  /** 相位裕度（deg），null 表示无法定义 */
  pmDeg: number | null;
  /** 相位裕度频率处环路增益 dB */
  gainAtPmDb: number | null;
  /** 增益穿越频率（rad/s），null 表示相位不穿越 −180° */
  wg: number | null;
  /** 增益裕度（dB），null 表示无穷大 */
  gmDb: number | null;
}

export interface StepSample {
  t: number;
  y: number;
}

export interface RootLocusResult {
  input: RootLocusInput;
  /** 根轨迹散点（每个 K 对应 3 个根） */
  locus: LocusSample[];
  /** 根轨迹 K 扫描上限 */
  kMax: number;
  criticalK: number;
  criticalOmega: number;
  breakaway: { re: number; k: number };
  centroid: number;
  asymptoteDeg: number[];
  uncompensatedPoles: ComplexPoint[];
  compensatedPoles: ComplexPoint[];
  uncompensated: LoopMargins & { stable: boolean; maxRe: number };
  compensated: LoopMargins & { stable: boolean; maxRe: number };
  stepUncomp: StepSample[];
  stepComp: StepSample[];
  compOvershootPct: number | null;
  compSettlingS: number | null;
  compStable: boolean;
}

/** 三次方程 s^3 + b s^2 + c s + d = 0 的解析根（实系数） */
export function cubicRoots(b: number, c: number, d: number): ComplexPoint[] {
  const shift = b / 3;
  const p = c - (b * b) / 3;
  const q = (2 * b * b * b) / 27 - (b * c) / 3 + d;
  const delta = (q / 2) * (q / 2) + (p / 3) * (p / 3) * (p / 3);
  if (delta >= 0) {
    const sq = Math.sqrt(delta);
    const u = Math.cbrt(-q / 2 + sq);
    const v = Math.cbrt(-q / 2 - sq);
    const r1 = u + v - shift;
    const re = -(u + v) / 2 - shift;
    const im = ((u - v) * Math.sqrt(3)) / 2;
    return [
      { re: r1, im: 0 },
      { re, im },
      { re, im: -im },
    ];
  }
  const m = Math.sqrt(-p / 3);
  const cosArg = Math.max(-1, Math.min(1, -q / (2 * m * m * m)));
  const theta = Math.acos(cosArg);
  return [0, 1, 2].map((k) => ({
    re: 2 * m * Math.cos((theta + 2 * Math.PI * k) / 3) - shift,
    im: 0,
  }));
}

/** 多项式（升幂系数，首一化）Durand–Kerner 复根求解 */
export function polyRoots(coeff: number[]): ComplexPoint[] {
  const n = coeff.length - 1;
  const lead = coeff[n]!;
  const a = coeff.map((v) => v / lead);
  const evalP = (z: ComplexPoint): ComplexPoint => {
    let re = a[n]!;
    let im = 0;
    for (let i = n - 1; i >= 0; i -= 1) {
      const nr = re * z.re - im * z.im + a[i]!;
      const ni = re * z.im + im * z.re;
      re = nr;
      im = ni;
    }
    return { re, im };
  };
  const roots: ComplexPoint[] = [];
  for (let i = 0; i < n; i += 1) {
    const ang = (2 * Math.PI * i) / n + 0.4;
    const rad = 0.4 + 0.1 * i;
    roots.push({
      re: rad * Math.cos(ang) + 1.3,
      im: rad * Math.sin(ang) + 0.9,
    });
  }
  for (let iter = 0; iter < 400; iter += 1) {
    let maxStep = 0;
    for (let i = 0; i < n; i += 1) {
      const zi = roots[i]!;
      const pv = evalP(zi);
      let dr = 1;
      let di = 0;
      for (let j = 0; j < n; j += 1) {
        if (j === i) continue;
        const zj = roots[j]!;
        const xr = zi.re - zj.re;
        const xi = zi.im - zj.im;
        const nr = dr * xr - di * xi;
        const ni = dr * xi + di * xr;
        dr = nr;
        di = ni;
      }
      const den = dr * dr + di * di;
      if (den < 1e-30) continue;
      const qr = (pv.re * dr + pv.im * di) / den;
      const qi = (pv.im * dr - pv.re * di) / den;
      roots[i] = { re: zi.re - qr, im: zi.im - qi };
      maxStep = Math.max(maxStep, Math.hypot(qr, qi));
    }
    if (maxStep < 1e-12) break;
  }
  return roots.map((r) => ({ re: r.re, im: Math.abs(r.im) < 1e-7 ? 0 : r.im }));
}

function loopMagDb(input: RootLocusInput, w: number, compensated: boolean): number {
  const { plantGainK: k, poleA: a, poleB: b, compZero: z, compPole: p, compGainKc: kc } = input;
  let mag = k / (w * Math.hypot(w, a) * Math.hypot(w, b));
  if (compensated) mag *= (kc * Math.hypot(w, z)) / Math.hypot(w, p);
  return 20 * Math.log10(Math.max(mag, 1e-300));
}

function loopPhaseDeg(input: RootLocusInput, w: number, compensated: boolean): number {
  const rad2deg = 180 / Math.PI;
  const { poleA: a, poleB: b, compZero: z, compPole: p } = input;
  let phase = -90 - Math.atan(w / a) * rad2deg - Math.atan(w / b) * rad2deg;
  if (compensated) phase += (Math.atan(w / z) - Math.atan(w / p)) * rad2deg;
  return phase;
}

function computeMargins(input: RootLocusInput, compensated: boolean): LoopMargins {
  const wMin = 1e-4;
  const wMax = 1e5;
  const steps = 6000;
  let wc: number | null = null;
  let pmDeg: number | null = null;
  let gainAtPmDb: number | null = null;
  let wg: number | null = null;
  let gmDb: number | null = null;
  let prevW = wMin;
  let prevMag = loopMagDb(input, wMin, compensated);
  let prevPhase = loopPhaseDeg(input, wMin, compensated);
  for (let i = 1; i <= steps; i += 1) {
    const w = wMin * Math.pow(wMax / wMin, i / steps);
    const mag = loopMagDb(input, w, compensated);
    const phase = loopPhaseDeg(input, w, compensated);
    if (wc === null && prevMag > 0 && mag <= 0) {
      const t = prevMag / (prevMag - mag);
      wc = prevW + (w - prevW) * t;
      const ph = prevPhase + (phase - prevPhase) * t;
      pmDeg = 180 + ph;
      gainAtPmDb = 0;
    }
    if (wg === null && prevPhase > -180 && phase <= -180) {
      const t = (prevPhase + 180) / (prevPhase - phase);
      wg = prevW + (w - prevW) * t;
      gmDb = -(prevMag + (mag - prevMag) * t);
    }
    prevW = w;
    prevMag = mag;
    prevPhase = phase;
  }
  if (gmDb !== null && Math.abs(gmDb) < 1e-12) gmDb = 0;
  return { wc, pmDeg, gainAtPmDb, wg, gmDb };
}

/** 闭环阶跃响应：分子/分母升幂系数，分母首一，可控标准型 + RK4 */
export function closedLoopStep(
  num: number[],
  den: number[],
  tEnd: number,
  points = 161,
): StepSample[] {
  const n = den.length - 1;
  const x = new Array<number>(n).fill(0);
  const deriv = (state: number[], u: number): number[] => {
    const dx = new Array<number>(n).fill(0);
    for (let i = 0; i < n - 1; i += 1) dx[i] = state[i + 1]!;
    let last = u;
    for (let i = 0; i < n; i += 1) last -= den[i]! * state[i]!;
    dx[n - 1] = last;
    return dx;
  };
  const output = (state: number[]): number => {
    let y = 0;
    for (let i = 0; i < num.length && i < n; i += 1) y += num[i]! * state[i]!;
    return y;
  };
  const out: StepSample[] = [{ t: 0, y: 0 }];
  const h = tEnd / (points - 1);
  const sub = 4;
  const dt = h / sub;
  for (let p = 1; p < points; p += 1) {
    for (let s = 0; s < sub; s += 1) {
      const k1 = deriv(x, 1);
      const x2 = x.map((v, i) => v + (dt / 2) * k1[i]!);
      const k2 = deriv(x2, 1);
      const x3 = x.map((v, i) => v + (dt / 2) * k2[i]!);
      const k3 = deriv(x3, 1);
      const x4 = x.map((v, i) => v + dt * k3[i]!);
      const k4 = deriv(x4, 1);
      for (let i = 0; i < n; i += 1) {
        x[i] = x[i]! + (dt / 6) * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!);
      }
    }
    out.push({ t: p * h, y: output(x) });
  }
  return out;
}

function stepMetrics(samples: StepSample[]): {
  overshootPct: number | null;
  settlingS: number | null;
} {
  if (samples.length === 0) return { overshootPct: null, settlingS: null };
  const last = samples[samples.length - 1]!.y;
  if (!Number.isFinite(last) || Math.abs(last - 1) > 0.05) return { overshootPct: null, settlingS: null };
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, s.y);
  let settle: number | null = 0;
  for (const s of samples) {
    if (Math.abs(s.y - 1) > 0.02) settle = s.t;
  }
  return {
    overshootPct: Math.max(0, (peak - 1) * 100),
    settlingS: settle,
  };
}

export function solveRootLocus(input: RootLocusInput): RootLocusResult {
  const { plantGainK: k, poleA: a, poleB: b, compZero: z, compPole: p, compGainKc: kc } = input;
  const vals = [k, a, b, z, p, kc];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (k < 0.01 || k > 1000) throw new Error("input");
  if (a < 0.1 || a > 50 || b < 0.1 || b > 50) throw new Error("input");
  if (z < 0.05 || z > 50 || p < 0.05 || p > 50) throw new Error("input");
  if (kc < 0.05 || kc > 50) throw new Error("input");
  if (Math.abs(a - b) < 1e-9) throw new Error("input");

  const criticalOmega = Math.sqrt(a * b);
  const criticalK = (a + b) * a * b;
  const kMax = criticalK * 4;
  const breakRe = (-(a + b) + Math.sqrt(a * a - a * b + b * b)) / 3;
  const breakK = -(breakRe ** 3 + (a + b) * breakRe ** 2 + a * b * breakRe);

  const locus: LocusSample[] = [];
  const samples = 150;
  for (let i = 0; i <= samples; i += 1) {
    const kk = kMax * (i / samples) ** 2;
    const roots = cubicRoots(a + b, a * b, kk);
    locus.push({
      k: kk,
      roots: roots.map((r) => ({ re: r.re, im: Math.abs(r.im) < 1e-9 ? 0 : r.im })),
    });
  }

  const uncompensatedPoles = cubicRoots(a + b, a * b, k);
  const compDen = [
    kc * k * z,
    a * b * p + kc * k,
    a * b + (a + b) * p,
    a + b + p,
    1,
  ];
  const compensatedPoles = polyRoots(compDen);
  const maxReUncomp = Math.max(...uncompensatedPoles.map((r) => r.re));
  const maxReComp = Math.max(...compensatedPoles.map((r) => r.re));
  const mU = computeMargins(input, false);
  const mC = computeMargins(input, true);

  const slow = Math.min(...compensatedPoles.map((r) => Math.abs(r.re)).filter((v) => v > 1e-6), 1);
  const tEnd = maxReComp < 0 ? Math.min(80, Math.max(2, 12 / slow)) : 20;
  const stepUncomp = closedLoopStep([k], [k, a * b, a + b, 1], tEnd, 161);
  const stepComp = closedLoopStep([kc * k * z, kc * k], compDen, tEnd, 161);
  const metrics = stepMetrics(stepComp);

  return {
    input,
    locus,
    kMax,
    criticalK,
    criticalOmega,
    breakaway: { re: breakRe, k: breakK },
    centroid: -(a + b) / 3,
    asymptoteDeg: [60, 180, -60],
    uncompensatedPoles,
    compensatedPoles,
    uncompensated: {
      ...mU,
      stable: maxReUncomp < 0,
      maxRe: maxReUncomp,
    },
    compensated: {
      ...mC,
      stable: maxReComp < 0,
      maxRe: maxReComp,
    },
    stepUncomp,
    stepComp,
    compOvershootPct: metrics.overshootPct,
    compSettlingS: maxReComp < 0 ? metrics.settlingS : null,
    compStable: maxReComp < 0,
  };
}
