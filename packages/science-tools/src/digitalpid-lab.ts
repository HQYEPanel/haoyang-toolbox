/**
 * 离散 PID 与增量式控制实验室。
 * 一阶对象 G(s) = K / (τ s + 1) 经零阶保持精确离散化：y(k+1) = a y(k) + b u(k)，
 * a = exp(−T/τ)，b = K(1 − a)。采用增量式（速度式）PID：
 * Δu(k) = q0 e(k) − q1 e(k−1) + q2 e(k−2)，
 * q0 = Kp + Ki T + Kd/T，q1 = Kp + 2 Kd/T，q2 = Kd/T，
 * 带输出限幅与条件抗积分饱和（限幅后 u(k) 作为下一步基准）。
 * 由 4 维增广状态矩阵求 z 平面闭环极点与稳定性，输出连续/采样响应曲线与性能指标。
 */

export interface DigitalPidInput {
  /** 对象增益 K */
  plantGain: number;
  /** 对象时间常数 τ（s） */
  timeConstantS: number;
  /** 采样周期 T（s） */
  sampleTimeS: number;
  kp: number;
  ki: number;
  kd: number;
  /** 控制量上限（0 表示不限幅），下限为 0 */
  uMax: number;
  /** 阶跃给定 r */
  setpoint: number;
}

export interface DigitalPidSample {
  k: number;
  t: number;
  y: number;
  u: number;
  e: number;
  saturated: boolean;
}

export interface DigitalPidCurvePoint {
  t: number;
  y: number;
  u: number;
}

export interface DigitalPidPole {
  re: number;
  im: number;
  mag: number;
}

export interface DigitalPidResult {
  input: DigitalPidInput;
  ad: number;
  bd: number;
  q0: number;
  q1: number;
  q2: number;
  charPoly: number[];
  poles: DigitalPidPole[];
  maxPoleMag: number;
  stable: boolean;
  samples: DigitalPidSample[];
  curve: DigitalPidCurvePoint[];
  finalY: number;
  overshootPct: number | null;
  riseTimeS: number | null;
  settlingTimeS: number | null;
  iae: number | null;
  ise: number | null;
  peakU: number;
  saturatedSteps: number;
  timeEndS: number;
}

type Mat = number[][];

function mulN(a: Mat, b: Mat): Mat {
  const n = a.length;
  const out: Mat = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      let sum = 0;
      for (let k = 0; k < n; k += 1) sum += a[i]![k]! * b[k]![j]!;
      out[i]![j] = sum;
    }
  }
  return out;
}

/** Faddeev–LeVerrier：返回升幂特征多项式系数 */
function charPolyN(m: Mat): number[] {
  const n = m.length;
  let b: Mat = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const c: number[] = [1];
  for (let k = 1; k <= n; k += 1) {
    const mb = mulN(m, b);
    let tr = 0;
    for (let i = 0; i < n; i += 1) tr += mb[i]![i]!;
    const ck = -tr / k;
    c.push(ck);
    b = mb;
    for (let i = 0; i < n; i += 1) b[i]![i] = b[i]![i]! + ck;
  }
  const asc: number[] = [];
  for (let i = n; i >= 0; i -= 1) asc.push(c[i]!);
  return asc;
}

/** Durand–Kerner 复根（升幂系数） */
function rootsPoly(coeff: number[]): { re: number; im: number }[] {
  const n = coeff.length - 1;
  const lead = coeff[n]!;
  const a = coeff.map((v) => v / lead);
  if (n === 1) return [{ re: -a[0]!, im: 0 }];
  const evalP = (zr: number, zi: number): [number, number] => {
    let re = a[n]!;
    let im = 0;
    for (let i = n - 1; i >= 0; i -= 1) {
      const nr = re * zr - im * zi + a[i]!;
      const ni = re * zi + im * zr;
      re = nr;
      im = ni;
    }
    return [re, im];
  };
  const rr: number[] = [];
  const ri: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const ang = (2 * Math.PI * i) / n + 0.35;
    const rad = 0.4 + 0.07 * i;
    rr.push(rad * Math.cos(ang) + 0.8);
    ri.push(rad * Math.sin(ang) + 0.6);
  }
  for (let iter = 0; iter < 400; iter += 1) {
    let maxStep = 0;
    for (let i = 0; i < n; i += 1) {
      const [pr, pi] = evalP(rr[i]!, ri[i]!);
      let dr = 1;
      let di = 0;
      for (let j = 0; j < n; j += 1) {
        if (j === i) continue;
        const xr = rr[i]! - rr[j]!;
        const xi = ri[i]! - ri[j]!;
        const nr = dr * xr - di * xi;
        const ni = dr * xi + di * xr;
        dr = nr;
        di = ni;
      }
      const den = dr * dr + di * di;
      if (den < 1e-24) continue;
      const sr = (pr * dr + pi * di) / den;
      const si = (pi * dr - pr * di) / den;
      rr[i] = rr[i]! - sr;
      ri[i] = ri[i]! - si;
      maxStep = Math.max(maxStep, Math.hypot(sr, si));
    }
    if (maxStep < 1e-12) break;
  }
  const out: { re: number; im: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const re = Math.abs(rr[i]!) < 1e-11 ? 0 : rr[i]!;
    const im = Math.abs(ri[i]!) < 1e-11 ? 0 : ri[i]!;
    out.push({ re, im });
  }
  return out;
}

export function solveDigitalPid(input: DigitalPidInput): DigitalPidResult {
  const { plantGain, timeConstantS, sampleTimeS, kp, ki, kd, uMax, setpoint } = input;
  const vals = [plantGain, timeConstantS, sampleTimeS, kp, ki, kd, uMax, setpoint];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (plantGain <= 0 || plantGain > 1000) throw new Error("input");
  if (timeConstantS <= 0 || timeConstantS > 1000) throw new Error("input");
  if (sampleTimeS <= 0 || sampleTimeS > 100) throw new Error("input");
  if (kp < 0 || ki < 0 || kd < 0 || kp > 1000 || ki > 1000 || kd > 1000) throw new Error("input");
  if (kp + ki + kd <= 0) throw new Error("input");
  if (uMax < 0 || uMax > 1000) throw new Error("input");
  if (setpoint <= 0 || setpoint > 100) throw new Error("input");

  const T = sampleTimeS;
  const a = Math.exp(-T / timeConstantS);
  const b = plantGain * (1 - a);
  const q0 = kp + ki * T + kd / T;
  const q1 = kp + (2 * kd) / T;
  const q2 = kd / T;

  // 无饱和线性闭环的最小状态模型（位置式形式与增量式等价）：
  // ki > 0：状态 [y_k, I_{k-1}, e_{k-1}]；ki = 0 且 kd > 0：状态 [y_k, e_{k-1}]；纯 P：标量 y_k
  const kpT = kp + kd / T;
  let charPoly: number[];
  if (ki > 0) {
    // 状态顺序 [y_k, I_{k-1}, e_{k-1}]，u_k = q0 e_k + I_{k-1} − (kd/T) e_{k-1}
    const m3: Mat = [
      [a - b * q0, b, -(b * kd) / T],
      [-ki * T, 1, 0],
      [-1, 0, 0],
    ];
    charPoly = charPolyN(m3);
  } else if (kd > 0) {
    const m2: Mat = [
      [a - b * kpT, -(b * kd) / T],
      [-1, 0],
    ];
    charPoly = charPolyN(m2);
  } else {
    charPoly = [-(a - b * kp), 1];
  }
  const roots = rootsPoly(charPoly);
  const poles: DigitalPidPole[] = roots.map((p) => ({ re: p.re, im: p.im, mag: Math.hypot(p.re, p.im) }));
  const maxPoleMag = Math.max(...poles.map((p) => p.mag));
  const stable = maxPoleMag < 1 - 1e-9;

  const timeEndS = Math.min(120, Math.max(10, 8 * timeConstantS, 20 * T));
  const nSamples = Math.ceil(timeEndS / T);
  const SUB = 10;
  const samples: DigitalPidSample[] = [];
  const curve: DigitalPidCurvePoint[] = [];

  let y = 0;
  let e1 = 0;
  let e2 = 0;
  let uPrev = 0;
  let peakU = 0;
  let saturatedSteps = 0;

  for (let k = 0; k <= nSamples; k += 1) {
    const t = k * T;
    const e = setpoint - y;
    const delta = q0 * e - q1 * e1 + q2 * e2;
    const uRaw = uPrev + delta;
    let u = uRaw;
    let sat = false;
    if (uMax > 0) {
      if (u > uMax) {
        u = uMax;
        sat = true;
      } else if (u < 0) {
        u = 0;
        sat = true;
      }
    }
    samples.push({ k, t, y, u, e, saturated: sat });
    peakU = Math.max(peakU, Math.abs(u));
    if (sat) saturatedSteps += 1;

    if (k < nSamples) {
      const subDt = T / SUB;
      for (let m = 0; m < SUB; m += 1) {
        const tau = m * subDt;
        const ac = Math.exp(-tau / timeConstantS);
        const yc = ac * y + plantGain * (1 - ac) * u;
        curve.push({ t: t + tau, y: yc, u });
      }
    } else {
      curve.push({ t, y, u });
    }

    const yNext = a * y + b * u;
    e2 = e1;
    e1 = e;
    uPrev = u;
    y = yNext;
  }

  const finalY = samples[samples.length - 1]!.y;

  let overshootPct: number | null = null;
  let riseTimeS: number | null = null;
  let settlingTimeS: number | null = null;
  let iae: number | null = null;
  let ise: number | null = null;

  if (stable) {
    let maxY = -Infinity;
    let t10: number | null = null;
    let t90: number | null = null;
    let lastOutsideIdx = -1;
    let iaeAcc = 0;
    let iseAcc = 0;
    for (let i = 0; i < curve.length; i += 1) {
      const pt = curve[i]!;
      maxY = Math.max(maxY, pt.y);
      const err = setpoint - pt.y;
      if (t10 === null && pt.y >= 0.1 * setpoint) t10 = pt.t;
      if (t10 !== null && t90 === null && pt.y >= 0.9 * setpoint) t90 = pt.t;
      if (Math.abs(err) > 0.02 * setpoint) lastOutsideIdx = i;
      if (i > 0) {
        const prev = curve[i - 1]!;
        const dtStep = pt.t - prev.t;
        const ePrev = setpoint - prev.y;
        iaeAcc += 0.5 * (Math.abs(err) + Math.abs(ePrev)) * dtStep;
        iseAcc += 0.5 * (err * err + ePrev * ePrev) * dtStep;
      }
    }
    overshootPct = Math.max(0, ((maxY - setpoint) / setpoint) * 100);
    if (t10 !== null && t90 !== null) riseTimeS = t90 - t10;
    if (lastOutsideIdx < 0) settlingTimeS = 0;
    else if (lastOutsideIdx < curve.length - 1) settlingTimeS = curve[lastOutsideIdx]!.t;
    else settlingTimeS = null;
    iae = iaeAcc;
    ise = iseAcc;
  }

  return {
    input,
    ad: a,
    bd: b,
    q0,
    q1,
    q2,
    charPoly,
    poles,
    maxPoleMag,
    stable,
    samples,
    curve,
    finalY,
    overshootPct,
    riseTimeS,
    settlingTimeS,
    iae,
    ise,
    peakU,
    saturatedSteps,
    timeEndS,
  };
}
