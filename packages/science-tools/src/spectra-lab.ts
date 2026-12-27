/**
 * 三层剪切框架振型分解反应谱法实验室：
 * 由楼层质量（t）与层间刚度（kN/m）构造三对角刚度矩阵，经 Jacobi 特征分解求自振周期与振型，
 * 按地震影响系数曲线 α(T) 计算各振型地震作用、位移与底部剪力，并用平方和开方（SRSS）组合。
 */

export interface SpectraInput {
  /** 第一层质量（t） */
  m1T: number;
  m2T: number;
  m3T: number;
  /** 第一层层间刚度（kN/m） */
  k1KnM: number;
  k2KnM: number;
  k3KnM: number;
  /** 层高（m） */
  storyHeightM: number;
  /** 结构阻尼比 ζ（0.02–0.15） */
  dampingRatio: number;
  /** 水平地震影响系数最大值 αmax（0.04–1.0） */
  alphaMax: number;
  /** 特征周期 Tg（s，0.2–1.5） */
  tgS: number;
}

export interface SpectraPoint {
  periodS: number;
  alpha: number;
}

export interface SpectraModeResult {
  index: number;
  periodS: number;
  omegaRadS: number;
  alpha: number;
  /** 以顶层分量为 1 归一化的振型 */
  shape: [number, number, number];
  /** 模态质量 M*=φᵀMφ（t） */
  modalMassT: number;
  /** 振型参与系数 γ = φᵀM·1 / M* */
  participation: number;
  /** 有效模态质量占比（%） */
  effectiveMassPct: number;
  /** 各楼层地震作用 Fji（kN） */
  forcesKn: [number, number, number];
  /** 该振型底部剪力 Vj（kN） */
  baseShearKn: number;
  /** 该振型楼层位移 uji（mm） */
  displacementsMm: [number, number, number];
}

export interface SpectraResult {
  input: SpectraInput;
  modes: [SpectraModeResult, SpectraModeResult, SpectraModeResult];
  /** 设计地震影响系数曲线（T = 0–6 s，121 点） */
  spectrum: SpectraPoint[];
  /** SRSS 组合楼层地震作用（kN，自下而上） */
  srssForcesKn: [number, number, number];
  /** SRSS 组合底部剪力（楼面作用之和，kN） */
  baseShearKn: number;
  /** 各振型底部剪力的 SRSS 值（kN） */
  baseShearModalSrssKn: number;
  /** 各振型底部剪力（kN） */
  modalBaseShearsKn: [number, number, number];
  /** 基底倾覆力矩（kN·m） */
  baseMomentKnM: number;
  /** SRSS 组合楼层位移（mm） */
  srssDisplacementsMm: [number, number, number];
  /** SRSS 组合层间位移（mm） */
  srssDriftsMm: [number, number, number];
  /** 最大层间位移（mm） */
  maxDriftMm: number;
  /** 最大层间位移角 Δ/h */
  driftAngle: number;
  /** 层间位移角分母 1/θ */
  driftDenominator: number;
  /** 各层楼层剪力（kN，底部到顶部） */
  storyShearsKn: [number, number, number];
  effectiveMassSumPct: number;
  totalMassT: number;
  totalWeightKn: number;
}

const G = 9.80665;

/** 地震影响系数曲线 α(T)：0–0.1 s 上升段、平台段、曲线下降段、直线下降段至 6 s。 */
export function designSpectrumAlpha(
  periodS: number,
  alphaMax: number,
  tgS: number,
  dampingRatio: number,
): number {
  const z = Math.min(0.15, Math.max(0.01, dampingRatio));
  const gamma = 0.9 + (0.05 - z) / (0.3 + 6 * z);
  const eta2Raw = 1 + (0.05 - z) / (0.08 + 1.6 * z);
  const eta2 = Math.min(1.3, Math.max(0.55, eta2Raw));
  const eta1 = Math.max(0, 0.02 + (0.05 - z) / (4 + 32 * z));
  const T = Math.max(0, periodS);
  const Tc = Math.min(6, T);
  if (Tc <= 0.1) return (0.45 + (eta2 - 0.45) * 10 * Tc) * alphaMax;
  if (Tc <= tgS) return eta2 * alphaMax;
  if (Tc <= 5 * tgS) return eta2 * Math.pow(tgS / Tc, gamma) * alphaMax;
  const v = (eta2 * Math.pow(0.2, gamma) - eta1 * (Tc - 5 * tgS)) * alphaMax;
  return Math.max(0, v);
}

function validateSpectra(input: SpectraInput): void {
  const nums = [
    input.m1T,
    input.m2T,
    input.m3T,
    input.k1KnM,
    input.k2KnM,
    input.k3KnM,
    input.storyHeightM,
    input.dampingRatio,
    input.alphaMax,
    input.tgS,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  for (const m of [input.m1T, input.m2T, input.m3T]) {
    if (m < 10 || m > 10000) throw new Error("input");
  }
  for (const k of [input.k1KnM, input.k2KnM, input.k3KnM]) {
    if (k < 1000 || k > 1e7) throw new Error("input");
  }
  if (input.storyHeightM < 2 || input.storyHeightM > 6) throw new Error("input");
  if (input.dampingRatio < 0.02 || input.dampingRatio > 0.15) throw new Error("input");
  if (input.alphaMax < 0.04 || input.alphaMax > 1) throw new Error("input");
  if (input.tgS < 0.2 || input.tgS > 1.5) throw new Error("input");
}

/** 实对称矩阵 Jacobi 特征分解：返回特征值与列向量组成的正交矩阵。 */
function jacobiEigen(input: number[][]): { values: number[]; vectors: number[][] } {
  const n = input.length;
  const a = input.map((row) => [...row]);
  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );
  for (let sweep = 0; sweep < 80; sweep += 1) {
    let off = 0;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) off += a[i]![j]! * a[i]![j]!;
    }
    if (off < 1e-22) break;
    for (let p = 0; p < n - 1; p += 1) {
      for (let q = p + 1; q < n; q += 1) {
        const apq = a[p]![q]!;
        if (Math.abs(apq) < 1e-14) continue;
        const theta = (a[q]![q]! - a[p]![p]!) / (2 * apq);
        const sign = theta >= 0 ? 1 : -1;
        const t = sign / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k += 1) {
          const akp = a[k]![p]!;
          const akq = a[k]![q]!;
          a[k]![p] = c * akp - s * akq;
          a[k]![q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k += 1) {
          const apk = a[p]![k]!;
          const aqk = a[q]![k]!;
          a[p]![k] = c * apk - s * aqk;
          a[q]![k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k += 1) {
          const vkp = v[k]![p]!;
          const vkq = v[k]![q]!;
          v[k]![p] = c * vkp - s * vkq;
          v[k]![q] = s * vkp + c * vkq;
        }
      }
    }
  }
  return { values: a.map((row, i) => row[i]!), vectors: v };
}

/** 振型分解反应谱法求解三层剪切框架地震作用与位移。 */
export function solveSpectra(input: SpectraInput): SpectraResult {
  validateSpectra(input);
  const masses = [input.m1T, input.m2T, input.m3T];
  const k1 = input.k1KnM;
  const k2 = input.k2KnM;
  const k3 = input.k3KnM;
  const K = [
    [k1 + k2, -k2, 0],
    [-k2, k2 + k3, -k3],
    [0, -k3, k3],
  ];
  const A = K.map((row, i) =>
    row.map((val, j) => val / Math.sqrt(masses[i]! * masses[j]!)),
  );
  const { values, vectors } = jacobiEigen(A);
  const order = [0, 1, 2].sort((a, b) => values[a]! - values[b]!);
  const totalMass = masses[0]! + masses[1]! + masses[2]!;
  const weights = masses.map((m) => m * G);

  const modes = order.map((col, idx): SpectraModeResult => {
    const raw = [0, 1, 2].map((i) => vectors[i]![col]! / Math.sqrt(masses[i]!));
    let roof = raw[2]!;
    if (Math.abs(roof) < 1e-7) {
      let maxAbs = 0;
      for (const r of raw) if (Math.abs(r) > maxAbs) maxAbs = Math.abs(r);
      roof = maxAbs > 0 ? Math.sign(raw[2]! || 1) * maxAbs : 1;
    }
    const shape = raw.map((r) => r / roof) as [number, number, number];
    const omega = Math.sqrt(Math.max(0, values[col]!));
    const period = (2 * Math.PI) / omega;
    const alpha = designSpectrumAlpha(period, input.alphaMax, input.tgS, input.dampingRatio);
    const modalMass =
      masses[0]! * shape[0] * shape[0] +
      masses[1]! * shape[1] * shape[1] +
      masses[2]! * shape[2] * shape[2];
    const mPhi = masses[0]! * shape[0] + masses[1]! * shape[1] + masses[2]! * shape[2];
    const participation = mPhi / modalMass;
    const effMass = (mPhi * mPhi) / modalMass;
    const forces = [0, 1, 2].map(
      (i) => alpha * participation * shape[i]! * weights[i]!,
    ) as [number, number, number];
    const sd = (alpha * G) / (omega * omega);
    const displacements = [0, 1, 2].map(
      (i) => participation * shape[i]! * sd * 1000,
    ) as [number, number, number];
    return {
      index: idx + 1,
      periodS: period,
      omegaRadS: omega,
      alpha,
      shape,
      modalMassT: modalMass,
      participation,
      effectiveMassPct: (effMass * 100) / totalMass,
      forcesKn: forces,
      baseShearKn: forces[0] + forces[1] + forces[2],
      displacementsMm: displacements,
    };
  }) as [SpectraModeResult, SpectraModeResult, SpectraModeResult];

  const srssForces = [0, 1, 2].map((i) =>
    Math.sqrt(
      modes.reduce((sum, mode) => sum + mode.forcesKn[i]! * mode.forcesKn[i]!, 0),
    ),
  ) as [number, number, number];
  const srssDisplacements = [0, 1, 2].map((i) =>
    Math.sqrt(
      modes.reduce((sum, mode) => sum + mode.displacementsMm[i]! * mode.displacementsMm[i]!, 0),
    ),
  ) as [number, number, number];
  const baseShearKn = srssForces[0] + srssForces[1] + srssForces[2];
  const modalBaseShearsKn = [modes[0].baseShearKn, modes[1].baseShearKn, modes[2].baseShearKn] as [
    number,
    number,
    number,
  ];
  const baseShearModalSrssKn = Math.sqrt(
    modalBaseShearsKn.reduce((sum, v) => sum + v * v, 0),
  );
  const h = input.storyHeightM;
  const baseMomentKnM = srssForces[0] * h + srssForces[1] * 2 * h + srssForces[2] * 3 * h;
  const srssDrifts = [
    srssDisplacements[0],
    srssDisplacements[1] - srssDisplacements[0],
    srssDisplacements[2] - srssDisplacements[1],
  ] as [number, number, number];
  const maxDrift = Math.max(...srssDrifts.map((d) => Math.abs(d)));
  const driftAngle = maxDrift / 1000 / h;
  const storyShears = [
    srssForces[0] + srssForces[1] + srssForces[2],
    srssForces[1] + srssForces[2],
    srssForces[2],
  ] as [number, number, number];

  const spectrum: SpectraPoint[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const T = i * 0.05;
    spectrum.push({
      periodS: T,
      alpha: designSpectrumAlpha(T, input.alphaMax, input.tgS, input.dampingRatio),
    });
  }

  return {
    input,
    modes,
    spectrum,
    srssForcesKn: srssForces,
    baseShearKn,
    baseShearModalSrssKn,
    modalBaseShearsKn,
    baseMomentKnM,
    srssDisplacementsMm: srssDisplacements,
    srssDriftsMm: srssDrifts,
    maxDriftMm: maxDrift,
    driftAngle,
    driftDenominator: driftAngle > 0 ? 1 / driftAngle : 0,
    storyShearsKn: storyShears,
    effectiveMassSumPct: modes[0].effectiveMassPct + modes[1].effectiveMassPct + modes[2].effectiveMassPct,
    totalMassT: totalMass,
    totalWeightKn: weights[0]! + weights[1]! + weights[2]!,
  };
}
