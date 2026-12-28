/**
 * 离散系统 z 平面根轨迹与采样控制实验室（纯函数）：
 * - 连续对象 G(s) = 1 / [s (s + a)]，经零阶保持器离散（采样周期 T）：
 *   G(z) = (b1 z + b0) / (z² + d1 z + d0)，b1 = (aT − 1 + E)/a，b0 = (1 − E − aT E)/a，
 *   d1 = −(1 + E)，d0 = E，E = exp(−aT)；
 * - 比例数字增益 K 的闭环特征方程 z² + (d1 + K b1) z + (d0 + K b0) = 0；
 * - 二阶 Schur 稳定条件 |A0| < 1 且 |A1| < 1 + A0（A1 = d1 + K b1，A0 = d0 + K b0），
 *   给出临界增益 Kcr（根轨迹与单位圆的交点）与稳定区间 (0, Kcr)；
 * - 输出 z 平面根轨迹扫描点、当前 K 的闭环极点、模、阻尼比/自然频率、阶跃响应与超调/调节时间。
 */

export interface ZRootInput {
  /** 对象参数 a（1/s，0.1–20） */
  plantA: number;
  /** 采样周期 T（s，0.01–2） */
  sampleTimeS: number;
  /** 当前比例增益 K（0–1e6） */
  gain: number;
}

export interface ZRoot {
  re: number;
  im: number;
}

export interface ZRootPoint {
  k: number;
  root1: ZRoot;
  root2: ZRoot;
}

export interface ZStepPoint {
  step: number;
  timeS: number;
  y: number;
}

export interface ZRootResult {
  input: ZRootInput;
  /** G(z) 分子/分母系数 */
  b1: number;
  b0: number;
  d1: number;
  d0: number;
  /** 临界比例增益（稳定区间上界） */
  criticalGain: number;
  /** 临界增益处的闭环极点（位于单位圆上） */
  criticalRoots: [ZRoot, ZRoot];
  /** 根轨迹绘图上限 */
  kMax: number;
  locus: ZRootPoint[];
  /** 当前增益下的闭环极点 */
  currentRoots: [ZRoot, ZRoot];
  maxMag: number;
  stable: boolean;
  /** 主导极点对应的等效阻尼比（离散映射，仅对稳定极点给出） */
  zeta: number | null;
  omegaNRadS: number | null;
  overshootEstPct: number | null;
  /** 当前增益下离散阶跃响应（稳定时 81 点；不稳定时为空） */
  response: ZStepPoint[];
  overshootPct: number | null;
  peakStep: number | null;
  settlingTimeS: number | null;
}

function rootsOf(A1: number, A0: number): [ZRoot, ZRoot] {
  const disc = A1 * A1 - 4 * A0;
  if (disc >= 0) {
    const sq = Math.sqrt(disc);
    return [
      { re: (-A1 + sq) / 2, im: 0 },
      { re: (-A1 - sq) / 2, im: 0 },
    ];
  }
  const im = Math.sqrt(-disc) / 2;
  return [
    { re: -A1 / 2, im },
    { re: -A1 / 2, im: -im },
  ];
}

function magOf(p: ZRoot): number {
  return Math.hypot(p.re, p.im);
}

export function solveZRootLocus(input: ZRootInput): ZRootResult {
  const { plantA: a, sampleTimeS: T, gain: K } = input;
  if (![a, T, K].every(Number.isFinite)) throw new Error("input");
  if (a < 0.1 || a > 20) throw new Error("input");
  if (T < 0.01 || T > 2) throw new Error("input");
  if (K < 0 || K > 1e6) throw new Error("input");

  const E = Math.exp(-a * T);
  const b1 = (a * T - 1 + E) / a;
  const b0 = (1 - E - a * T * E) / a;
  const d1 = -(1 + E);
  const d0 = E;
  if (!(b0 > 0) || !(b1 > 0)) throw new Error("input");

  // Schur 稳定边界：|A0| = 1 或 A1 = 1 + A0（A1 = −(1 + A0) 仅在 K = 0 处取等号）
  const kA0 = (1 - E) / b0;
  const kA1 = b1 > b0 ? (2 * (1 + E)) / (b1 - b0) : Number.POSITIVE_INFINITY;
  const criticalGain = Math.min(kA0, kA1);
  if (!(criticalGain > 0) || !Number.isFinite(criticalGain)) throw new Error("input");

  const critRoots = rootsOf(d1 + criticalGain * b1, d0 + criticalGain * b0);
  const kMax = criticalGain * 2.2;
  const locusCount = 480;
  const locus: ZRootPoint[] = [];
  for (let i = 0; i <= locusCount; i += 1) {
    const k = (kMax * i) / locusCount;
    const [r1, r2] = rootsOf(d1 + k * b1, d0 + k * b0);
    locus.push({ k, root1: r1, root2: r2 });
  }

  const [cur1, cur2] = rootsOf(d1 + K * b1, d0 + K * b0);
  const maxMag = Math.max(magOf(cur1), magOf(cur2));
  const stable = K > 0 && K < criticalGain && maxMag < 1 - 1e-12;

  // 主导极点（模较大者）→ 连续等效阻尼比与自然频率
  let zeta: number | null = null;
  let omegaNRadS: number | null = null;
  let overshootEstPct: number | null = null;
  const dominant = magOf(cur1) >= magOf(cur2) ? cur1 : cur2;
  if (stable) {
    const mag = magOf(dominant);
    if (mag > 1e-12) {
      const lnMag = Math.log(mag);
      const theta = Math.atan2(dominant.im, dominant.re);
      const denom = Math.sqrt(lnMag * lnMag + theta * theta);
      zeta = denom > 1e-12 ? -lnMag / denom : 1;
      zeta = Math.max(-1, Math.min(1, zeta));
      omegaNRadS = denom / T;
      overshootEstPct = zeta < 1 ? Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) * 100 : 0;
    }
  }

  // 离散阶跃响应：T(z) = K(b1 z + b0) / [z² + A1 z + A0]
  const response: ZStepPoint[] = [];
  let overshootPct: number | null = null;
  let peakStep: number | null = null;
  let settlingTimeS: number | null = null;
  if (stable) {
    const A1 = d1 + K * b1;
    const A0 = d0 + K * b0;
    const steps = 80;
    const y: number[] = [];
    for (let n = 0; n <= steps; n += 1) {
      const uPrev = n - 1 >= 0 ? 1 : 0;
      const uPrev2 = n - 2 >= 0 ? 1 : 0;
      const y1 = n - 1 >= 0 ? y[n - 1]! : 0;
      const y2 = n - 2 >= 0 ? y[n - 2]! : 0;
      const val = K * b1 * uPrev + K * b0 * uPrev2 - A1 * y1 - A0 * y2;
      y.push(val);
      response.push({ step: n, timeS: n * T, y: val });
    }
    let maxY = -Infinity;
    let maxIdx = 0;
    for (let n = 0; n <= steps; n += 1) {
      if (y[n]! > maxY) {
        maxY = y[n]!;
        maxIdx = n;
      }
    }
    overshootPct = Math.max(0, (maxY - 1) * 100);
    peakStep = maxIdx;
    let lastOut = -1;
    for (let n = 0; n <= steps; n += 1) {
      if (Math.abs(y[n]! - 1) > 0.02) lastOut = n;
    }
    settlingTimeS = lastOut < 0 ? 0 : lastOut * T;
    if (lastOut === steps) settlingTimeS = null;
  }

  return {
    input,
    b1,
    b0,
    d1,
    d0,
    criticalGain,
    criticalRoots: [critRoots[0], critRoots[1]],
    kMax,
    locus,
    currentRoots: [cur1, cur2],
    maxMag,
    stable,
    zeta,
    omegaNRadS,
    overshootEstPct,
    response,
    overshootPct,
    peakStep,
    settlingTimeS,
  };
}
