/**
 * 状态观测器与观测器极点配置实验室（二阶 SISO 系统）。
 * x' = A x + B u，y = C x。由能观性矩阵 Wo = [C; C A] 判定能观性，
 * 用对偶 Ackermann 公式求全维龙伯格观测器增益 L，使 (A − L C) 的特征值为期望观测器极点；
 * 在初值偏差下用 RK4 积分真实系统与观测器的联合动力学，输出 y/ŷ、状态估计与误差范数。
 */

export interface ObserverInput {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
  b1: number;
  b2: number;
  c1: number;
  c2: number;
  /** 期望观测器极点（实数） */
  pole1: number;
  pole2: number;
}

export interface ObsComplex {
  re: number;
  im: number;
}

export interface ObserverSample {
  t: number;
  y: number;
  yhat: number;
  x1: number;
  x1hat: number;
  x2: number;
  x2hat: number;
  errNorm: number;
}

export interface ObserverResult {
  input: ObserverInput;
  observable: boolean;
  observabilityDet: number;
  observabilityMatrix: [[number, number], [number, number]];
  openPoles: ObsComplex[];
  observerPoles: ObsComplex[];
  gainL: [number, number] | null;
  aObs: [[number, number], [number, number]] | null;
  charPoly: [number, number, number] | null;
  series: ObserverSample[];
  settleTimeS: number | null;
  initialErrNorm: number;
  finalErrNorm: number | null;
  timeEndS: number;
}

function quadRoots(tr: number, det: number): ObsComplex[] {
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

export function solveObserver(input: ObserverInput): ObserverResult {
  const { a11, a12, a21, a22, b1, b2, c1, c2, pole1, pole2 } = input;
  const nums = [a11, a12, a21, a22, b1, b2, c1, c2, pole1, pole2];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if ([a11, a12, a21, a22].some((v) => Math.abs(v) > 50)) throw new Error("input");
  if (Math.abs(b1) > 50 || Math.abs(b2) > 50) throw new Error("input");
  if (Math.abs(c1) > 20 || Math.abs(c2) > 20 || Math.hypot(c1, c2) < 1e-6) throw new Error("input");
  if (pole1 >= 0 || pole2 >= 0) throw new Error("input");
  if (pole1 < -50 || pole2 < -50) throw new Error("input");

  const ca1 = c1 * a11 + c2 * a21;
  const ca2 = c1 * a12 + c2 * a22;
  const woMatrix: [[number, number], [number, number]] = [
    [c1, c2],
    [ca1, ca2],
  ];
  const det = c1 * ca2 - c2 * ca1;
  const observable = Math.abs(det) > 1e-9;

  const openTr = a11 + a22;
  const openDet = a11 * a22 - a12 * a21;
  const openPoles = quadRoots(openTr, openDet);

  let gainL: [number, number] | null = null;
  let aObs: [[number, number], [number, number]] | null = null;
  let observerPoles: ObsComplex[] = [];
  let charPoly: [number, number, number] | null = null;

  const slowest = Math.min(Math.abs(pole1), Math.abs(pole2));
  const timeEndS = Math.min(30, Math.max(1.5, 10 / slowest));

  const simulate = (L: [number, number] | null): { series: ObserverSample[]; settleTimeS: number | null; initialErrNorm: number; finalErrNorm: number | null } => {
    // 真实系统自由响应：x(0) = (1, 0.5)；观测器初值 (0, 0)，u = 0
    let x1 = 1;
    let x2 = 0.5;
    let h1 = 0;
    let h2 = 0;
    const l1 = L ? L[0] : 0;
    const l2 = L ? L[1] : 0;
    const deriv = (p1: number, p2: number, q1: number, q2: number): [number, number, number, number] => {
      const y = c1 * p1 + c2 * p2;
      const yhat = c1 * q1 + c2 * q2;
      const innov = y - yhat;
      return [
        a11 * p1 + a12 * p2 + b1 * 0,
        a21 * p1 + a22 * p2 + b2 * 0,
        a11 * q1 + a12 * q2 + l1 * innov,
        a21 * q1 + a22 * q2 + l2 * innov,
      ];
    };
    const points = 201;
    const h = timeEndS / (points - 1);
    const sub = 4;
    const dt = h / sub;
    const series: ObserverSample[] = [];
    const push = (t: number): void => {
      const y = c1 * x1 + c2 * x2;
      const yhat = c1 * h1 + c2 * h2;
      series.push({
        t,
        y,
        yhat,
        x1,
        x1hat: h1,
        x2,
        x2hat: h2,
        errNorm: Math.hypot(x1 - h1, x2 - h2),
      });
    };
    push(0);
    for (let p = 1; p < points; p += 1) {
      for (let s = 0; s < sub; s += 1) {
        const k1 = deriv(x1, x2, h1, h2);
        const k2 = deriv(x1 + (dt / 2) * k1[0], x2 + (dt / 2) * k1[1], h1 + (dt / 2) * k1[2], h2 + (dt / 2) * k1[3]);
        const k3 = deriv(x1 + (dt / 2) * k2[0], x2 + (dt / 2) * k2[1], h1 + (dt / 2) * k2[2], h2 + (dt / 2) * k2[3]);
        const k4 = deriv(x1 + dt * k3[0], x2 + dt * k3[1], h1 + dt * k3[2], h2 + dt * k3[3]);
        x1 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
        x2 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
        h1 += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
        h2 += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);
      }
      push(p * h);
    }
    const initialErrNorm = series[0]!.errNorm;
    const final = series[series.length - 1]!.errNorm;
    let settle: number | null = 0;
    const threshold = 0.02 * initialErrNorm;
    for (const pt of series) {
      if (pt.errNorm > threshold) settle = pt.t;
    }
    const finalErrNorm = final <= threshold ? final : null;
    return { series, settleTimeS: final <= threshold ? settle : null, initialErrNorm, finalErrNorm };
  };

  let sim: { series: ObserverSample[]; settleTimeS: number | null; initialErrNorm: number; finalErrNorm: number | null };
  if (observable) {
    // 对偶 Ackermann：L = [0,1]·(Wo 转置的逆)·φ(A 转置) 的转置
    const beta1 = -(pole1 + pole2);
    const beta0 = pole1 * pole2;
    const a2_11 = a11 * a11 + a12 * a21;
    const a2_12 = a11 * a12 + a12 * a22;
    const a2_21 = a21 * a11 + a22 * a21;
    const a2_22 = a21 * a12 + a22 * a22;
    const p11 = a2_11 + beta1 * a11 + beta0;
    const p12 = a2_12 + beta1 * a12;
    const p21 = a2_21 + beta1 * a21;
    const p22 = a2_22 + beta1 * a22 + beta0;
    const r1 = -c2 / det;
    const r2 = c1 / det;
    const l1 = r1 * p11 + r2 * p12;
    const l2 = r1 * p21 + r2 * p22;
    gainL = [l1, l2];
    const ao: [[number, number], [number, number]] = [
      [a11 - l1 * c1, a12 - l1 * c2],
      [a21 - l2 * c1, a22 - l2 * c2],
    ];
    aObs = ao;
    const oTr = ao[0][0] + ao[1][1];
    const oDet = ao[0][0] * ao[1][1] - ao[0][1] * ao[1][0];
    observerPoles = quadRoots(oTr, oDet);
    charPoly = [oDet, -oTr, 1];
    sim = simulate(gainL);
  } else {
    sim = simulate(null);
  }

  return {
    input,
    observable,
    observabilityDet: det,
    observabilityMatrix: woMatrix,
    openPoles,
    observerPoles,
    gainL,
    aObs,
    charPoly,
    series: sim.series,
    settleTimeS: sim.settleTimeS,
    initialErrNorm: sim.initialErrNorm,
    finalErrNorm: sim.finalErrNorm,
    timeEndS,
  };
}
