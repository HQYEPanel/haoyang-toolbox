/**
 * 抽水试验与 Theis 非稳定井流实验室。
 * 单井定流量抽水：u = r²S/(4Tt)，降深 s = Q·W(u)/(4πT)（W 为井函数 E1）。
 * 同时给出 Jacob 直线近似、理论斜率与截距时间，并生成带确定性噪声的观测数据
 * 做对数直线拟合，反演含水层参数 T 与 S。
 */

/** 余弦积分常数 −γ（Euler–Mascheroni） */
const EULER = 0.5772156649015329;
const LN10 = Math.LN10;

export interface PumpingInput {
  /** 导水系数 T（m²/d） */
  transmissivityM2d: number;
  /** 储水系数 S */
  storativity: number;
  /** 抽水流量 Q（m³/d） */
  pumpingRateM3d: number;
  /** 观测孔距抽水井距离 r（m） */
  distanceM: number;
  /** 抽水时间 t（d） */
  timeD: number;
}

export interface PumpingFit {
  points: { tD: number; sM: number }[];
  slopeM: number;
  intercept: number;
  /** 拟合直线 s = 0 时的时间 t0（d） */
  t0D: number;
  tFit: number;
  sFit: number;
  r2: number;
  tErrPct: number;
  sErrPct: number;
}

export interface PumpingResult {
  input: PumpingInput;
  u: number;
  wellFunction: number;
  drawdownM: number;
  jacobDrawdownM: number;
  jacobErrPct: number;
  jacobSlope: number;
  jacobT0D: number;
  curve: { tD: number; sM: number }[];
  fit: PumpingFit;
}

/** 指数积分 E1(x)：x≤1 用收敛级数，x>1 用连分式（Lentz 法） */
export function expInt1(x: number): number {
  if (!(x > 0) || !Number.isFinite(x)) throw new Error("input");
  if (x <= 1) {
    let sum = -EULER - Math.log(x);
    let fact = 1;
    let power = 1;
    for (let n = 1; n <= 80; n += 1) {
      fact *= n;
      power *= -x;
      const term = power / (n * fact);
      sum -= term;
      if (Math.abs(term) < 1e-17 * Math.max(1, Math.abs(sum))) break;
    }
    return sum;
  }
  // E1(x) = e^{-x} · h，h 的连分式由 Modified Lentz 求值
  const tiny = 1e-300;
  let b = x + 1;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i += 1) {
    const a = -i * i;
    b += 2;
    d = a * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + a / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(-x) * h;
}

/** Theis 井函数 W(u) = E1(u) */
export function theisWellFunction(u: number): number {
  return expInt1(u);
}

export function solvePumping(input: PumpingInput): PumpingResult {
  const { transmissivityM2d: T, storativity: S, pumpingRateM3d: Q, distanceM: r, timeD: t } = input;
  if ([T, S, Q, r, t].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (T < 0.1 || T > 5000) throw new Error("input");
  if (S < 1e-6 || S > 0.5) throw new Error("input");
  if (Q < 10 || Q > 20000) throw new Error("input");
  if (r < 1 || r > 2000) throw new Error("input");
  if (t < 0.001 || t > 365) throw new Error("input");

  const u = (r * r * S) / (4 * T * t);
  const W = theisWellFunction(u);
  const s = (Q / (4 * Math.PI * T)) * W;

  const slope = (LN10 * Q) / (4 * Math.PI * T);
  const t0 = (r * r * S) / (2.25 * T);
  const sJacob = slope * Math.log10(2.25 * T * t / (r * r * S));
  const jacobErrPct = s !== 0 ? ((sJacob - s) / s) * 100 : 0;

  // 时间曲线（对数坐标均匀）
  const tMin = Math.max(1e-4, Math.min(t, t0) * 0.05);
  const tMax = Math.max(t * 1.3, t0 * 150, 1);
  const curve: { tD: number; sM: number }[] = [];
  for (let i = 0; i <= 90; i += 1) {
    const tt = tMin * Math.pow(tMax / tMin, i / 90);
    const uu = (r * r * S) / (4 * T * tt);
    curve.push({ tD: tt, sM: (Q / (4 * Math.PI * T)) * theisWellFunction(uu) });
  }

  // 直线段观测数据（u 约 0.008 起，14 点覆盖 1.3 个对数周期）与确定性噪声
  const tStart = 30 * ((r * r * S) / (4 * T));
  const points: { tD: number; sM: number }[] = [];
  for (let i = 0; i < 14; i += 1) {
    const tt = tStart * Math.pow(10, i * 0.1);
    const sl = slope * Math.log10(2.25 * T * tt / (r * r * S));
    const noise = 1 + 0.008 * Math.sin(1.7 * i + 0.4) + 0.004 * Math.cos(2.9 * i);
    points.push({ tD: tt, sM: sl * noise });
  }
  // 对 lg t 线性回归
  let sx = 0;
  let sy = 0;
  for (const p of points) {
    sx += Math.log10(p.tD);
    sy += p.sM;
  }
  const n = points.length;
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    const dx = Math.log10(p.tD) - mx;
    const dy = p.sM - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  const mObs = sxy / sxx;
  const bObs = my - mObs * mx;
  let sse = 0;
  for (const p of points) {
    const pred = mObs * Math.log10(p.tD) + bObs;
    sse += (p.sM - pred) ** 2;
  }
  const r2 = syy > 0 ? 1 - sse / syy : 1;
  const t0Fit = Math.pow(10, -bObs / mObs);
  const tFit = (LN10 * Q) / (4 * Math.PI * mObs);
  const sFit = (2.25 * tFit * t0Fit) / (r * r);

  return {
    input,
    u,
    wellFunction: W,
    drawdownM: s,
    jacobDrawdownM: sJacob,
    jacobErrPct,
    jacobSlope: slope,
    jacobT0D: t0,
    curve,
    fit: {
      points,
      slopeM: mObs,
      intercept: bObs,
      t0D: t0Fit,
      tFit,
      sFit,
      r2,
      tErrPct: ((tFit - T) / T) * 100,
      sErrPct: ((sFit - S) / S) * 100,
    },
  };
}
