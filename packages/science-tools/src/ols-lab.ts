/**
 * 多元线性回归（OLS）实验室：两个自变量 + 截距，正规方程求解系数，
 * 给出拟合值、残差、R²、调整 R²、残差标准误、系数标准误、t 统计量、双侧 p 值、
 * 整体 F 检验与 p 值、方差膨胀因子 VIF（共线性诊断）。
 */
import { fTailP, studentTTwoSidedP } from "./inference";

export interface OlsInput {
  /** 自变量 1 样本（与 x2、y 等长，至少 5 个观测） */
  x1: number[];
  /** 自变量 2 样本 */
  x2: number[];
  /** 因变量样本 */
  y: number[];
  /** 显著性水平 α */
  alpha: number;
}

export interface OlsCoefficient {
  name: "intercept" | "x1" | "x2";
  estimate: number;
  se: number;
  t: number;
  p: number;
  significant: boolean;
}

export interface OlsResult {
  input: OlsInput;
  n: number;
  dfResidual: number;
  coefficients: OlsCoefficient[];
  r2: number;
  adjR2: number;
  sse: number;
  ssr: number;
  sst: number;
  residualStdError: number;
  rmse: number;
  fStatistic: number;
  fPValue: number;
  vifX1: number;
  vifX2: number;
  fitted: number[];
  residuals: number[];
}

function invert3(matrix: number[][]): number[][] {
  const aug = matrix.map((row, i) => [...row, i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0]);
  for (let col = 0; col < 3; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < 3; r += 1) {
      if (Math.abs(aug[r]![col]!) > Math.abs(aug[pivot]![col]!)) pivot = r;
    }
    const pv = aug[pivot]![col]!;
    if (!Number.isFinite(pv) || Math.abs(pv) < 1e-12) throw new Error("input");
    [aug[col], aug[pivot]] = [aug[pivot]!, aug[col]!];
    const scale = pv;
    for (let j = 0; j < 6; j += 1) aug[col]![j] = aug[col]![j]! / scale;
    for (let r = 0; r < 3; r += 1) {
      if (r === col) continue;
      const factor = aug[r]![col]!;
      if (factor === 0) continue;
      for (let j = 0; j < 6; j += 1) aug[r]![j] = aug[r]![j]! - factor * aug[col]![j]!;
    }
  }
  return aug.map((row) => row.slice(3));
}

function validateOls(input: OlsInput): void {
  const { x1, x2, y } = input;
  if (!Array.isArray(x1) || !Array.isArray(x2) || !Array.isArray(y)) throw new Error("input");
  const n = x1.length;
  if (n < 5 || n > 200 || x2.length !== n || y.length !== n) throw new Error("input");
  if (x1.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)) throw new Error("input");
  if (x2.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)) throw new Error("input");
  if (y.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e9)) throw new Error("input");
  if (!Number.isFinite(input.alpha) || input.alpha < 0.001 || input.alpha > 0.25) throw new Error("input");
}

/** 求解二元线性回归 y = b0 + b1·x1 + b2·x2。 */
export function solveOls(input: OlsInput): OlsResult {
  validateOls(input);
  const { x1, x2, y, alpha } = input;
  const n = y.length;

  const xtx = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const xty = [0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    const row = [1, x1[i]!, x2[i]!];
    for (let a = 0; a < 3; a += 1) {
      xty[a] = xty[a]! + row[a]! * y[i]!;
      for (let b = 0; b < 3; b += 1) xtx[a]![b] = xtx[a]![b]! + row[a]! * row[b]!;
    }
  }
  const inv = invert3(xtx);
  const beta = [0, 1, 2].map((a) => inv[a]![0]! * xty[0]! + inv[a]![1]! * xty[1]! + inv[a]![2]! * xty[2]!);
  const b0 = beta[0]!;
  const b1 = beta[1]!;
  const b2 = beta[2]!;

  const fitted: number[] = [];
  const residuals: number[] = [];
  let sse = 0;
  let meanY = 0;
  for (let i = 0; i < n; i += 1) meanY += y[i]!;
  meanY /= n;
  let sst = 0;
  for (let i = 0; i < n; i += 1) {
    const f = b0 + b1 * x1[i]! + b2 * x2[i]!;
    const e = y[i]! - f;
    fitted.push(f);
    residuals.push(e);
    sse += e * e;
    sst += (y[i]! - meanY) ** 2;
  }
  if (!(sst > 0)) throw new Error("input");
  const ssr = Math.max(0, sst - sse);
  const dfResidual = n - 3;
  const s2 = sse / dfResidual;
  const residualStdError = Math.sqrt(Math.max(0, s2));
  const rmse = Math.sqrt(sse / n);
  const r2 = 1 - sse / sst;
  const adjR2 = 1 - (1 - r2) * ((n - 1) / dfResidual);

  const names: Array<"intercept" | "x1" | "x2"> = ["intercept", "x1", "x2"];
  const coefficients: OlsCoefficient[] = names.map((name, idx) => {
    const se = Math.sqrt(Math.max(0, s2 * inv[idx]![idx]!));
    const t = se > 0 ? beta[idx]! / se : Number.POSITIVE_INFINITY;
    const p = Number.isFinite(t) ? studentTTwoSidedP(t, dfResidual) : 0;
    return { name, estimate: beta[idx]!, se, t, p, significant: p < alpha };
  });

  const fStatistic = sse > 0 ? (ssr / 2) / (sse / dfResidual) : Number.POSITIVE_INFINITY;
  const fPValue = Number.isFinite(fStatistic) ? fTailP(fStatistic, 2, dfResidual) : 0;

  let mx1 = 0;
  let mx2 = 0;
  for (let i = 0; i < n; i += 1) {
    mx1 += x1[i]!;
    mx2 += x2[i]!;
  }
  mx1 /= n;
  mx2 /= n;
  let s11 = 0;
  let s22 = 0;
  let s12 = 0;
  for (let i = 0; i < n; i += 1) {
    const d1 = x1[i]! - mx1;
    const d2 = x2[i]! - mx2;
    s11 += d1 * d1;
    s22 += d2 * d2;
    s12 += d1 * d2;
  }
  if (!(s11 > 0) || !(s22 > 0)) throw new Error("input");
  const r12 = s12 / Math.sqrt(s11 * s22);
  const denom = 1 - r12 * r12;
  if (!(denom > 1e-9)) throw new Error("input");
  const vif = 1 / denom;

  return {
    input,
    n,
    dfResidual,
    coefficients,
    r2,
    adjR2,
    sse,
    ssr,
    sst,
    residualStdError,
    rmse,
    fStatistic,
    fPValue,
    vifX1: vif,
    vifX2: vif,
    fitted,
    residuals,
  };
}
