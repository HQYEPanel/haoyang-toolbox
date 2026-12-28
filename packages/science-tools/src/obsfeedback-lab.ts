/**
 * 观测器–状态反馈联合整定实验室（纯函数）：
 * - 二阶 SISO 系统 x' = A x + B u，输出 y = C x，C = [1, 0]（仅 x1 可测）；
 * - 状态反馈增益 K 由 Ackermann 公式配置闭环极点 p1、p2（特征多项式 s² − (p1+p2)s + p1 p2）；
 * - 全阶观测器增益 L 按特征多项式匹配配置观测器极点 o1、o2：A − L C 的迹与行列式分别等于 o1+o2 与 o1 o2；
 * - 分离原理：4 维增广系统 [x; e]（e = x − x̂）的块三角矩阵特征值等于反馈极点与观测器极点的并集；
 * - 参考阶跃 r = 1 经静态前馈 N̄ = −1/(C·Acl⁻¹·B) 使理想闭环稳态输出为 1；系统静止起步 x(0) = 0，
 *   观测器初始估计误差 e(0) = x(0) − x̂(0) = (0.5, −0.5)，用 RK4 积分比较理想全状态反馈与
 *   基于观测器的实际输出反馈响应，并给出观测误差衰减到初值 1% 的时间。
 */

export interface ObsFeedbackInput {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
  b1: number;
  b2: number;
  /** 期望闭环极点 1（负实数，−50 至 −0.05） */
  fbPole1: number;
  /** 期望闭环极点 2（负实数） */
  fbPole2: number;
  /** 期望观测器极点 1（负实数） */
  obsPole1: number;
  /** 期望观测器极点 2（负实数） */
  obsPole2: number;
}

export interface Pole2 {
  re: number;
  im: number;
}

export interface RespMetrics {
  overshootPct: number;
  /** 峰值时间（单调无超调时为 null） */
  peakTimeS: number | null;
  settlingTimeS: number;
  steadyValue: number;
}

export interface ObsSimPoint {
  t: number;
  yIdeal: number;
  yActual: number;
  errNorm: number;
}

export interface ObsFeedbackResult {
  input: ObsFeedbackInput;
  feedbackGain: [number, number];
  observerGain: [number, number];
  closedLoopMatrix: [[number, number], [number, number]];
  observerMatrix: [[number, number], [number, number]];
  feedbackPoles: [Pole2, Pole2];
  observerPoles: [Pole2, Pole2];
  /** 极点配置最大误差 max|实际 − 期望| */
  poleError: number;
  /** 分离原理校验：反馈极点与观测器极点均配置到位且全部位于左半平面 */
  separated: boolean;
  /** 静态前馈增益 N̄ = 1 / DC（参考 r 经 N̄·r 进入控制律） */
  feedforwardGain: number;
  ideal: RespMetrics;
  actual: RespMetrics;
  errorInitNorm: number;
  /** 观测误差范数首次并保持低于初值 1% 的时间（s） */
  errorSettlingS: number;
  points: ObsSimPoint[];
  simEndS: number;
}

type M2 = [[number, number], [number, number]];

function matMul(p: M2, q: M2): M2 {
  return [
    [p[0][0] * q[0][0] + p[0][1] * q[1][0], p[0][0] * q[0][1] + p[0][1] * q[1][1]],
    [p[1][0] * q[0][0] + p[1][1] * q[1][0], p[1][0] * q[0][1] + p[1][1] * q[1][1]],
  ];
}

function eigenvalues2(m: M2): [Pole2, Pole2] {
  const tr = m[0][0] + m[1][1];
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const disc = tr * tr - 4 * det;
  if (disc >= 0) {
    const sq = Math.sqrt(disc);
    const l1 = (tr + sq) / 2;
    const l2 = (tr - sq) / 2;
    return [
      { re: l1, im: 0 },
      { re: l2, im: 0 },
    ];
  }
  const sq = Math.sqrt(-disc) / 2;
  return [
    { re: tr / 2, im: sq },
    { re: tr / 2, im: -sq },
  ];
}

function poleRange(value: number): boolean {
  return Number.isFinite(value) && value <= -0.05 && value >= -50;
}

export function solveObsFeedback(input: ObsFeedbackInput): ObsFeedbackResult {
  const { a11, a12, a21, a22, b1, b2, fbPole1, fbPole2, obsPole1, obsPole2 } = input;
  const nums = [a11, a12, a21, a22, b1, b2, fbPole1, fbPole2, obsPole1, obsPole2];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if ([a11, a12, a21, a22, b1, b2].some((v) => Math.abs(v) > 1000)) throw new Error("input");
  if (!poleRange(fbPole1) || !poleRange(fbPole2)) throw new Error("input");
  if (!poleRange(obsPole1) || !poleRange(obsPole2)) throw new Error("input");
  if ((b1 === 0 && b2 === 0)) throw new Error("uncontrollable");
  if (Math.abs(a12) < 1e-9) throw new Error("unobservable");

  // 能控性矩阵 Wc = [B, AB]
  const ab1 = a11 * b1 + a12 * b2;
  const ab2 = a21 * b1 + a22 * b2;
  const detWc = b1 * ab2 - b2 * ab1;
  if (Math.abs(detWc) < 1e-9) throw new Error("uncontrollable");

  // φ(A) = A² + α1 A + α0 I，α1 = −(p1+p2)，α0 = p1 p2
  const alpha1 = -(fbPole1 + fbPole2);
  const alpha0 = fbPole1 * fbPole2;
  const A: M2 = [
    [a11, a12],
    [a21, a22],
  ];
  const A2 = matMul(A, A);
  const phi: M2 = [
    [A2[0][0] + alpha1 * a11 + alpha0, A2[0][1] + alpha1 * a12],
    [A2[1][0] + alpha1 * a21, A2[1][1] + alpha1 * a22 + alpha0],
  ];
  // K = [0 1] · Wc⁻¹ · φ(A)，Wc⁻¹ = (1/det)[[ab2, −b1], [−ab1, b1]]? 注意列约定
  // Wc = [[b1, ab1], [b2, ab2]] → Wc⁻¹ = (1/detWc)·[[ab2, −ab1], [−b2, b1]]
  const invWc: M2 = [
    [ab2 / detWc, -ab1 / detWc],
    [-b2 / detWc, b1 / detWc],
  ];
  // 行向量 e2ᵀ = [0, 1] 乘 invWc 得 invWc 第二行
  const row0 = invWc[1][0];
  const row1 = invWc[1][1];
  const k1 = row0 * phi[0][0] + row1 * phi[1][0];
  const k2 = row0 * phi[0][1] + row1 * phi[1][1];

  // 观测器增益 L：char(A − L C) = s² − (o1+o2)s + o1 o2，C = [1, 0]
  const l1 = a11 + a22 - (obsPole1 + obsPole2);
  const l2 = (obsPole1 * obsPole2 - (a11 - l1) * a22 + a12 * a21) / a12;

  const closedLoopMatrix: M2 = [
    [a11 - b1 * k1, a12 - b1 * k2],
    [a21 - b2 * k1, a22 - b2 * k2],
  ];
  const observerMatrix: M2 = [
    [a11 - l1, a12],
    [a21 - l2, a22],
  ];
  const feedbackPoles = eigenvalues2(closedLoopMatrix);
  const observerPoles = eigenvalues2(observerMatrix);

  const wantFb = [...[fbPole1, fbPole2]].sort((p, q) => q - p);
  const gotFb = feedbackPoles.map((p) => p.re).sort((p, q) => q - p);
  const wantObs = [...[obsPole1, obsPole2]].sort((p, q) => q - p);
  const gotObs = observerPoles.map((p) => p.re).sort((p, q) => q - p);
  const errFb = Math.max(Math.abs(gotFb[0]! - wantFb[0]!), Math.abs(gotFb[1]! - wantFb[1]!));
  const errObs = Math.max(Math.abs(gotObs[0]! - wantObs[0]!), Math.abs(gotObs[1]! - wantObs[1]!));
  const poleError = Math.max(errFb, errObs);
  const separated = poleError < 1e-6 && wantFb.every((p) => p < 0) && wantObs.every((p) => p < 0);

  // ---- 静态前馈：使理想闭环直流增益为 1 ----
  const clDet = closedLoopMatrix[0][0] * closedLoopMatrix[1][1] - closedLoopMatrix[0][1] * closedLoopMatrix[1][0];
  if (!(Math.abs(clDet) > 1e-12)) throw new Error("input");
  const invTimesB = [
    (closedLoopMatrix[1][1] * b1 - closedLoopMatrix[0][1] * b2) / clDet,
    (-closedLoopMatrix[1][0] * b1 + closedLoopMatrix[0][0] * b2) / clDet,
  ];
  const dcGain = -invTimesB[0]!;
  if (!Number.isFinite(dcGain) || Math.abs(dcGain) < 1e-9) throw new Error("input");
  const feedforwardGain = 1 / dcGain;

  // ---- 仿真：s = [x1, x2, e1, e2]，x(0) = 0，e(0) = (0.5, −0.5) ----
  const lambdaMin = Math.min(Math.abs(fbPole1), Math.abs(fbPole2), Math.abs(obsPole1), Math.abs(obsPole2));
  const simEndS = Math.min(80, Math.max(3, 8 / lambdaMin));
  const steps = 4000;
  const h = simEndS / steps;
  const lc00 = a11 - l1;
  const lc10 = a21 - l2;

  const derivObs = (s: number[]): number[] => {
    const x1 = s[0]!;
    const x2 = s[1]!;
    const e1 = s[2]!;
    const e2 = s[3]!;
    const xh1 = x1 - e1;
    const xh2 = x2 - e2;
    const u = feedforwardGain - k1 * xh1 - k2 * xh2;
    return [
      a11 * x1 + a12 * x2 + b1 * u,
      a21 * x1 + a22 * x2 + b2 * u,
      lc00 * e1 + a12 * e2,
      lc10 * e1 + a22 * e2,
    ];
  };
  const derivIdeal = (s: number[]): number[] => {
    const x1 = s[0]!;
    const x2 = s[1]!;
    const u = feedforwardGain - k1 * x1 - k2 * x2;
    return [a11 * x1 + a12 * x2 + b1 * u, a21 * x1 + a22 * x2 + b2 * u];
  };
  const rk4 = (f: (s: number[]) => number[], s: number[], dt: number): number[] => {
    const k1v = f(s);
    const s2 = s.map((v, i) => v + 0.5 * dt * k1v[i]!);
    const k2v = f(s2);
    const s3 = s.map((v, i) => v + 0.5 * dt * k2v[i]!);
    const k3v = f(s3);
    const s4 = s.map((v, i) => v + dt * k3v[i]!);
    const k4v = f(s4);
    return s.map((v, i) => v + (dt / 6) * (k1v[i]! + 2 * k2v[i]! + 2 * k3v[i]! + k4v[i]!));
  };

  let xIdeal = [0, 0];
  let sObs = [0, 0, 0.5, -0.5];
  const errorInitNorm = Math.hypot(0.5, -0.5);
  const raw: { t: number; yIdeal: number; yActual: number; errNorm: number }[] = [
    { t: 0, yIdeal: xIdeal[0]!, yActual: sObs[0]!, errNorm: errorInitNorm },
  ];
  for (let i = 1; i <= steps; i += 1) {
    xIdeal = rk4(derivIdeal, xIdeal, h);
    sObs = rk4(derivObs, sObs, h);
    raw.push({
      t: i * h,
      yIdeal: xIdeal[0]!,
      yActual: sObs[0]!,
      errNorm: Math.hypot(sObs[2]!, sObs[3]!),
    });
  }

  const metricsOf = (pick: (p: (typeof raw)[number]) => number): RespMetrics => {
    const tail = raw.slice(Math.floor(steps * 0.95));
    const steady = tail.reduce((acc, p) => acc + pick(p), 0) / tail.length;
    const scale = Math.abs(steady) > 1e-12 ? Math.abs(steady) : 1;
    let maxVal = -Infinity;
    let peakIdx = 0;
    for (let i = 0; i <= steps; i += 1) {
      const y = pick(raw[i]!);
      if (y > maxVal) {
        maxVal = y;
        peakIdx = i;
      }
    }
    let settleIdx = 0;
    for (let i = 0; i <= steps; i += 1) {
      if (Math.abs(pick(raw[i]!) - steady) > 0.02 * scale) settleIdx = i;
    }
    return {
      overshootPct: Math.max(0, ((maxVal - steady) / scale) * 100),
      peakTimeS: peakIdx <= Math.floor(steps * 0.985) ? raw[peakIdx]!.t : null,
      settlingTimeS: raw[settleIdx]!.t,
      steadyValue: steady,
    };
  };
  const ideal = metricsOf((p) => p.yIdeal);
  const actual = metricsOf((p) => p.yActual);

  // 误差衰减到初值 1% 并保持的时间
  const threshold = 0.01 * errorInitNorm;
  let lastAbove = 0;
  for (let i = 0; i <= steps; i += 1) {
    if (raw[i]!.errNorm > threshold) lastAbove = i;
  }
  const errorSettlingS = raw[lastAbove]!.t;

  const stride = Math.max(1, Math.round(steps / 200));
  const points: ObsSimPoint[] = [];
  for (let i = 0; i <= steps; i += stride) {
    const p = raw[i]!;
    points.push({ t: p.t, yIdeal: p.yIdeal, yActual: p.yActual, errNorm: p.errNorm });
  }
  if (points[points.length - 1]!.t < simEndS - 1e-9) {
    const p = raw[steps]!;
    points.push({ t: p.t, yIdeal: p.yIdeal, yActual: p.yActual, errNorm: p.errNorm });
  }

  return {
    input,
    feedbackGain: [k1, k2],
    observerGain: [l1, l2],
    closedLoopMatrix,
    observerMatrix,
    feedbackPoles,
    observerPoles,
    poleError,
    separated,
    feedforwardGain,
    ideal,
    actual,
    errorInitNorm,
    errorSettlingS,
    points,
    simEndS,
  };
}
