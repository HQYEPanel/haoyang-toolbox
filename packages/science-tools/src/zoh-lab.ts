/**
 * 采样控制系统与零阶保持（ZOH）离散化实验室。
 * 连续对象 G(s) = K / [s(s+a)] 经零阶保持器离散化：Ad = e 的 A·T 次方，Bd = ∫e 的 A·τ 次方 B dτ；
 * 采用数字比例控制器 u(k) = Kp·(r − y(k))，比较连续闭环与采样保持离散闭环的阶跃响应、
 * 极点位置、稳定性、最大极点模与临界采样周期。
 */

export interface ZohInput {
  /** 对象增益 K */
  plantGainK: number;
  /** 对象时间常数参数 a（1/s） */
  plantA: number;
  /** 数字比例控制器增益 Kp */
  controllerKp: number;
  /** 采样周期 T（s） */
  sampleTimeS: number;
}

export interface ZohPole {
  re: number;
  im: number;
  mag: number;
}

export interface ZohSample {
  t: number;
  /** 连续闭环输出 */
  yCont: number;
  /** 采样保持离散闭环输出（零阶保持） */
  yDisc: number;
}

export interface ZohResult {
  input: ZohInput;
  /** 连续对象矩阵 Ad、Bd */
  ad: [[number, number], [number, number]];
  bd: [number, number];
  contPoles: { re: number; im: number }[];
  discPoles: ZohPole[];
  contStable: boolean;
  discStable: boolean;
  maxPoleMag: number;
  /** 离散闭环稳定所允许的最大采样周期（数值扫描；null 表示未找到） */
  criticalSampleTimeS: number | null;
  steadyState: number;
  contOvershootPct: number | null;
  contSettlingS: number | null;
  series: ZohSample[];
  timeEndS: number;
}

function quadRoots(tr: number, det: number): { re: number; im: number }[] {
  const disc = tr * tr - 4 * det;
  if (disc >= 0) {
    const sq = Math.sqrt(disc);
    return [
      { re: (tr + sq) / 2, im: 0 },
      { re: (tr - sq) / 2, im: 0 },
    ];
  }
  const im = Math.sqrt(-disc) / 2;
  return [
    { re: tr / 2, im },
    { re: tr / 2, im: -im },
  ];
}

function discreteModel(K: number, a: number, T: number): {
  ad: [[number, number], [number, number]];
  bd: [number, number];
} {
  const e = Math.exp(-a * T);
  const ad: [[number, number], [number, number]] = [
    [1, (1 - e) / a],
    [0, e],
  ];
  const bd: [number, number] = [K * (T / a - (1 - e) / (a * a)), (K * (1 - e)) / a];
  return { ad, bd };
}

function discClosed(K: number, a: number, Kp: number, T: number): {
  tr: number;
  det: number;
  poles: ZohPole[];
  maxMag: number;
  stable: boolean;
} {
  const { ad, bd } = discreteModel(K, a, T);
  // A_d − B_d·Kp·C，C = [1, 0]
  const m11 = ad[0][0] - bd[0] * Kp;
  const m12 = ad[0][1];
  const m21 = ad[1][0] - bd[1] * Kp;
  const m22 = ad[1][1];
  const tr = m11 + m22;
  const det = m11 * m22 - m12 * m21;
  const roots = quadRoots(tr, det);
  const poles = roots.map((p) => ({ re: p.re, im: p.im, mag: Math.hypot(p.re, p.im) }));
  const maxMag = Math.max(...poles.map((p) => p.mag));
  return { tr, det, poles, maxMag, stable: maxMag < 1 - 1e-9 };
}

function findCriticalSampleTime(K: number, a: number, Kp: number): number | null {
  const tiny = discClosed(K, a, Kp, 1e-4);
  if (!tiny.stable) return null;
  let prevT = 1e-4;
  let T = 0.001;
  for (let i = 0; i < 700; i += 1) {
    const st = discClosed(K, a, Kp, T).stable;
    if (!st) {
      let lo = prevT;
      let hi = T;
      for (let k = 0; k < 50; k += 1) {
        const mid = (lo + hi) / 2;
        if (discClosed(K, a, Kp, mid).stable) lo = mid;
        else hi = mid;
      }
      return lo;
    }
    prevT = T;
    T *= 1.02;
    if (T > 500) break;
  }
  return null;
}

export function solveZoh(input: ZohInput): ZohResult {
  const { plantGainK: K, plantA: a, controllerKp: Kp, sampleTimeS: T } = input;
  if ([K, a, Kp, T].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (K < 0.1 || K > 20) throw new Error("input");
  if (a < 0.05 || a > 20) throw new Error("input");
  if (Kp < 0.05 || Kp > 20) throw new Error("input");
  if (T < 0.001 || T > 20) throw new Error("input");

  const { ad, bd } = discreteModel(K, a, T);
  const contPoles = quadRoots(-a, Kp * K);
  const disc = discClosed(K, a, Kp, T);
  const contStable = contPoles.every((p) => p.re < 0);

  // 离散闭环 x(k+1) = Md·x(k) + bd·Kp，y(k) = x1(k)
  const m11 = ad[0][0] - bd[0] * Kp;
  const m12 = ad[0][1];
  const m13 = bd[0] * Kp;
  const m21 = ad[1][0] - bd[1] * Kp;
  const m22 = ad[1][1];
  const m23 = bd[1] * Kp;

  // 连续闭环 x' = [x2, −KpK·x1 − a·x2 + KpK]，输出 y = x1
  const contDeriv = (x1: number, x2: number): [number, number] => [x2, -Kp * K * x1 - a * x2 + Kp * K];

  const slowest = Math.max(0.1, Math.min(Math.abs(contPoles[0]!.re), Math.abs(contPoles[1]!.re)));
  const timeEndS = Math.min(30, Math.max(2, 10 / slowest));
  const points = 241;
  const h = timeEndS / (points - 1);
  const sub = 4;
  const dt = h / sub;
  const series: ZohSample[] = [];
  let cx1 = 0;
  let cx2 = 0;
  let dx1 = 0;
  let dx2 = 0;
  let kStep = 0;
  series.push({ t: 0, yCont: 0, yDisc: 0 });
  for (let p = 1; p < points; p += 1) {
    for (let s = 0; s < sub; s += 1) {
      const k1 = contDeriv(cx1, cx2);
      const k2 = contDeriv(cx1 + (dt / 2) * k1[0], cx2 + (dt / 2) * k1[1]);
      const k3 = contDeriv(cx1 + (dt / 2) * k2[0], cx2 + (dt / 2) * k2[1]);
      const k4 = contDeriv(cx1 + dt * k3[0], cx2 + dt * k3[1]);
      cx1 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      cx2 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    }
    const t = p * h;
    const targetK = Math.floor(t / T + 1e-9);
    while (kStep < targetK) {
      const nx1 = m11 * dx1 + m12 * dx2 + m13;
      const nx2 = m21 * dx1 + m22 * dx2 + m23;
      dx1 = nx1;
      dx2 = nx2;
      kStep += 1;
    }
    series.push({ t, yCont: cx1, yDisc: dx1 });
  }

  // 连续性能指标
  let peak = 0;
  for (const s of series) peak = Math.max(peak, s.yCont);
  const finalY = series[series.length - 1]!.yCont;
  const contSettled = Math.abs(finalY - 1) < 0.05;
  let settle: number | null = 0;
  for (const s of series) {
    if (Math.abs(s.yCont - 1) > 0.02) settle = s.t;
  }
  const critical = findCriticalSampleTime(K, a, Kp);

  return {
    input,
    ad,
    bd,
    contPoles,
    discPoles: disc.poles,
    contStable,
    discStable: disc.stable,
    maxPoleMag: disc.maxMag,
    criticalSampleTimeS: critical,
    steadyState: contStable ? 1 : NaN,
    contOvershootPct: contSettled ? Math.max(0, (peak - 1) * 100) : null,
    contSettlingS: contSettled ? settle : null,
    series,
    timeEndS,
  };
}
