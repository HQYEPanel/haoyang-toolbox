/**
 * 降阶观测器与状态反馈实验室（二阶系统，输出 y = x1）。
 * 系统 x' = A x + B u，仅 x1 可测。构造龙伯格降阶观测器估计 x2：
 * z = x2hat − L y，z' = p z + (p L + a21 − L a11) y + (b2 − L b1) u，
 * 其中 p 为期望观测器极点，L = (a22 − p) / a12。用估计状态实现状态反馈 u = r − k1 y − k2 x2hat，
 * 并与全状态反馈响应对比，RK4 积分真实系统、观测器与全状态参考系统。
 */

export interface RedObserverInput {
  a11: number;
  a12: number;
  a21: number;
  a22: number;
  b1: number;
  b2: number;
  k1: number;
  k2: number;
  /** 期望降阶观测器极点（负实数） */
  observerPole: number;
  /** 观测器初始偏差 x2hat(0) − x2(0) */
  initialError: number;
  /** 阶跃给定 r */
  setpoint: number;
}

export interface RedObserverSample {
  t: number;
  yFull: number;
  yObs: number;
  x2: number;
  x2hat: number;
  err: number;
}

export interface RedObserverResult {
  input: RedObserverInput;
  observabilityDet: number;
  observerGainL: number;
  observerPole: number;
  closedLoopTrace: number;
  closedLoopDet: number;
  closedLoopPoles: { re: number; im: number }[];
  closedLoopStable: boolean;
  ySteady: number | null;
  fullOvershootPct: number | null;
  obsOvershootPct: number | null;
  fullSettlingS: number | null;
  obsSettlingS: number | null;
  initialError: number;
  finalError: number;
  errorSettleS: number | null;
  series: RedObserverSample[];
  timeEndS: number;
}

function quadRoots(tr: number, det: number): { re: number; im: number }[] {
  const disc = tr * tr - 4 * det;
  if (disc >= -1e-12) {
    const sq = Math.sqrt(Math.max(0, disc));
    const a = (tr + sq) / 2;
    const b = (tr - sq) / 2;
    return Math.abs(a - b) < 1e-9
      ? [{ re: tr / 2, im: 0 }]
      : [
          { re: a, im: 0 },
          { re: b, im: 0 },
        ];
  }
  const im = Math.sqrt(-disc) / 2;
  return [
    { re: tr / 2, im },
    { re: tr / 2, im: -im },
  ];
}

export function solveRedObserver(input: RedObserverInput): RedObserverResult {
  const {
    a11,
    a12,
    a21,
    a22,
    b1,
    b2,
    k1,
    k2,
    observerPole,
    initialError,
    setpoint,
  } = input;
  const vals = [a11, a12, a21, a22, b1, b2, k1, k2, observerPole, initialError, setpoint];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if ([a11, a12, a21, a22].some((v) => Math.abs(v) > 50)) throw new Error("input");
  if ([b1, b2].some((v) => Math.abs(v) > 100)) throw new Error("input");
  if (k1 < 0 || k2 < 0 || k1 > 200 || k2 > 200) throw new Error("input");
  if (Math.abs(a12) < 1e-9) throw new Error("input");
  if (observerPole > -0.01 || observerPole < -100) throw new Error("input");
  if (Math.abs(initialError) > 20) throw new Error("input");
  if (setpoint < 0.01 || setpoint > 100) throw new Error("input");

  const observerGainL = (a22 - observerPole) / a12;

  // 全状态反馈闭环矩阵 A − B K
  const m11 = a11 - b1 * k1;
  const m12 = a12 - b1 * k2;
  const m21 = a21 - b2 * k1;
  const m22 = a22 - b2 * k2;
  const trace = m11 + m22;
  const det = m11 * m22 - m12 * m21;
  const closedLoopPoles = quadRoots(trace, det);
  const closedLoopStable = closedLoopPoles.every((p) => p.re < -1e-9);

  // 稳态输出：y_ss = r · [1, 0]·(−M)^−1·B
  let ySteady: number | null = null;
  if (closedLoopStable && Math.abs(det) > 1e-9) {
    // N = −M = [[−m11, −m12], [−m21, −m22]]，N·x = B·r
    const n11 = -m11;
    const n12 = -m12;
    const n21 = -m21;
    const n22 = -m22;
    const nDet = n11 * n22 - n12 * n21;
    if (Math.abs(nDet) > 1e-9) {
      ySteady = (setpoint * (n22 * b1 - n12 * b2)) / nDet;
    }
  }

  let rateMin = 1;
  for (const p of closedLoopPoles) {
    const rate = Math.abs(p.re);
    if (rate > 1e-6) rateMin = Math.min(rateMin, rate);
  }
  rateMin = Math.min(rateMin, Math.abs(observerPole));
  const timeEndS = Math.min(20, Math.max(8, 8 / Math.max(rateMin, 0.4)));

  const steps = Math.min(9000, Math.max(2000, Math.round(timeEndS / 0.002)));
  const dt = timeEndS / steps;
  const stride = Math.max(1, Math.floor(steps / 420));

  // 观测器实现：z' = p z + (p L + a21 − L a11) y + (b2 − L b1) u，u = r − k1 y − k2 (z + L y)
  const cY = observerPole * observerGainL + a21 - observerGainL * a11;
  const cU = b2 - observerGainL * b1;

  const obsDeriv = (x1: number, x2: number, z: number): [number, number, number] => {
    const x2hat = z + observerGainL * x1;
    const u = setpoint - k1 * x1 - k2 * x2hat;
    return [
      a11 * x1 + a12 * x2 + b1 * u,
      a21 * x1 + a22 * x2 + b2 * u,
      observerPole * z + cY * x1 + cU * u,
    ];
  };
  const fullDeriv = (x1: number, x2: number): [number, number] => {
    const u = setpoint - k1 * x1 - k2 * x2;
    return [a11 * x1 + a12 * x2 + b1 * u, a21 * x1 + a22 * x2 + b2 * u];
  };

  let ox1 = 0;
  let ox2 = 0;
  let oz = initialError;
  let fx1 = 0;
  let fx2 = 0;

  const series: RedObserverSample[] = [];
  let maxFull = 0;
  let maxObs = 0;
  let fullOutside: number | null = null;
  let obsOutside: number | null = null;
  let errOutside: number | null = null;
  const absErr0 = Math.abs(initialError);
  const errBand = Math.max(0.02 * absErr0, 1e-4);
  const band = ySteady !== null ? Math.abs(ySteady) * 0.02 : null;

  const pushSample = (t: number): void => {
    const x2hat = oz + observerGainL * ox1;
    const err = ox2 - x2hat;
    series.push({ t, yFull: fx1, yObs: ox1, x2: ox2, x2hat, err });
    maxFull = Math.max(maxFull, fx1);
    maxObs = Math.max(maxObs, ox1);
    if (band !== null) {
      if (Math.abs(fx1 - (ySteady as number)) > band) fullOutside = t;
      if (Math.abs(ox1 - (ySteady as number)) > band) obsOutside = t;
    }
    if (Math.abs(err) > errBand) errOutside = t;
  };

  pushSample(0);
  for (let i = 0; i < steps; i += 1) {
    const h = dt;

    // 观测器闭环 3 维 RK4
    {
      const k1a = obsDeriv(ox1, ox2, oz);
      const k1b = obsDeriv(ox1 + (h / 2) * k1a[0], ox2 + (h / 2) * k1a[1], oz + (h / 2) * k1a[2]);
      const k1c = obsDeriv(ox1 + (h / 2) * k1b[0], ox2 + (h / 2) * k1b[1], oz + (h / 2) * k1b[2]);
      const k1d = obsDeriv(ox1 + h * k1c[0], ox2 + h * k1c[1], oz + h * k1c[2]);
      ox1 += (h / 6) * (k1a[0] + 2 * k1b[0] + 2 * k1c[0] + k1d[0]);
      ox2 += (h / 6) * (k1a[1] + 2 * k1b[1] + 2 * k1c[1] + k1d[1]);
      oz += (h / 6) * (k1a[2] + 2 * k1b[2] + 2 * k1c[2] + k1d[2]);
    }

    // 全状态反馈 2 维 RK4
    {
      const k2a = fullDeriv(fx1, fx2);
      const k2b = fullDeriv(fx1 + (h / 2) * k2a[0], fx2 + (h / 2) * k2a[1]);
      const k2c = fullDeriv(fx1 + (h / 2) * k2b[0], fx2 + (h / 2) * k2b[1]);
      const k2d = fullDeriv(fx1 + h * k2c[0], fx2 + h * k2c[1]);
      fx1 += (h / 6) * (k2a[0] + 2 * k2b[0] + 2 * k2c[0] + k2d[0]);
      fx2 += (h / 6) * (k2a[1] + 2 * k2b[1] + 2 * k2c[1] + k2d[1]);
    }

    if ((i + 1) % stride === 0 || i === steps - 1) {
      pushSample((i + 1) * dt);
    }
  }

  const last = series[series.length - 1]!;
  const overshoot = (maxVal: number): number | null => {
    if (ySteady === null || ySteady <= 1e-9) return null;
    return Math.max(0, ((maxVal - ySteady) / ySteady) * 100);
  };
  const settling = (outside: number | null): number | null => {
    if (ySteady === null) return null;
    if (outside === null) return 0;
    if (outside >= timeEndS - 1e-9) return null;
    return outside;
  };

  return {
    input,
    observabilityDet: a12,
    observerGainL,
    observerPole,
    closedLoopTrace: trace,
    closedLoopDet: det,
    closedLoopPoles,
    closedLoopStable,
    ySteady,
    fullOvershootPct: overshoot(maxFull),
    obsOvershootPct: overshoot(maxObs),
    fullSettlingS: settling(fullOutside),
    obsSettlingS: settling(obsOutside),
    initialError: absErr0,
    finalError: Math.abs(last.err),
    errorSettleS: errOutside === null ? 0 : errOutside >= timeEndS - 1e-9 ? null : errOutside,
    series,
    timeEndS,
  };
}

/** 供组件使用的观测器实现系数（避免重复推导） */
export function redObserverCoeffs(input: RedObserverInput): {
  L: number;
  cY: number;
  cU: number;
} {
  const L = (input.a22 - input.observerPole) / input.a12;
  return {
    L,
    cY: input.observerPole * L + input.a21 - L * input.a11,
    cU: input.b2 - L * input.b1,
  };
}
