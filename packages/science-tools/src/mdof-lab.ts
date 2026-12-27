/**
 * 两自由度剪切型结构动力学实验室：
 * 由楼层质量（t）与层间刚度（kN/m）求解广义特征值问题，得到自振频率、周期、
 * 振型与有效模态质量；采用比例阻尼模态叠加给出初始位移自由振动时程与基底剪力。
 */

export interface MdofInput {
  /** 第一层质量 m1（t） */
  m1T: number;
  /** 第二层质量 m2（t） */
  m2T: number;
  /** 第一层刚度 k1（kN/m） */
  k1KnM: number;
  /** 第二层刚度 k2（kN/m） */
  k2KnM: number;
  /** 模态阻尼比 ζ（0–0.5） */
  dampingRatio: number;
  /** 第一层初始位移（mm） */
  u1InitMm: number;
  /** 第二层初始位移（mm） */
  u2InitMm: number;
}

export interface MdofMode {
  index: number;
  omegaRadS: number;
  freqHz: number;
  periodS: number;
  /** 以第一层分量为 1 归一化的振型 [φ1, φ2] */
  shape: [number, number];
  /** 质量归一化振型 */
  orthonormal: [number, number];
  /** 质量归一化振型对应的广义质量（t） */
  modalMassT: number;
  /** 基底激励模态参与系数 Γ = φᵀM·1 */
  participation: number;
  /** 有效模态质量占总质量百分比 */
  effectiveMassPct: number;
}

export interface MdofPoint {
  tS: number;
  u1Mm: number;
  u2Mm: number;
  driftMm: number;
  /** 基底剪力 k1·u1（kN） */
  baseShearKn: number;
}

export interface MdofResult {
  input: MdofInput;
  modes: [MdofMode, MdofMode];
  durationS: number;
  points: MdofPoint[];
  maxAbsU1Mm: number;
  maxAbsU2Mm: number;
  maxAbsDriftMm: number;
  maxAbsBaseShearKn: number;
  /** 两层总质量（t） */
  totalMassT: number;
}

const POINTS = 401;
const CYCLES = 6;

function validateMdof(input: MdofInput): void {
  const nums = [
    input.m1T,
    input.m2T,
    input.k1KnM,
    input.k2KnM,
    input.dampingRatio,
    input.u1InitMm,
    input.u2InitMm,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.m1T < 1 || input.m1T > 10000 || input.m2T < 1 || input.m2T > 10000) throw new Error("input");
  if (input.k1KnM < 100 || input.k1KnM > 1e8 || input.k2KnM < 100 || input.k2KnM > 1e8) throw new Error("input");
  if (input.dampingRatio < 0 || input.dampingRatio > 0.5) throw new Error("input");
  if (Math.abs(input.u1InitMm) > 500 || Math.abs(input.u2InitMm) > 500) throw new Error("input");
}

/** 求解两自由度剪切框架的自振特性与自由振动时程。 */
export function solveMdof(input: MdofInput): MdofResult {
  validateMdof(input);
  const m1 = input.m1T;
  const m2 = input.m2T;
  const k1 = input.k1KnM;
  const k2 = input.k2KnM;
  const totalMass = m1 + m2;

  const b = (k1 + k2) * m2 + k2 * m1;
  const disc = Math.max(0, b * b - 4 * m1 * m2 * k1 * k2);
  const lam1 = (b - Math.sqrt(disc)) / (2 * m1 * m2);
  const lam2 = (b + Math.sqrt(disc)) / (2 * m1 * m2);
  const omegas: [number, number] = [Math.sqrt(lam1), Math.sqrt(lam2)];

  const modes: MdofMode[] = [0, 1].map((i) => {
    const omega = omegas[i]!;
    const ratio = (k1 + k2 - omega * omega * m1) / k2;
    const shape: [number, number] = [1, ratio];
    const massNorm = Math.sqrt(m1 + m2 * ratio * ratio);
    const orthonormal: [number, number] = [1 / massNorm, ratio / massNorm];
    const participation = (m1 + m2 * ratio) / massNorm;
    return {
      index: i + 1,
      omegaRadS: omega,
      freqHz: omega / (2 * Math.PI),
      periodS: (2 * Math.PI) / omega,
      shape,
      orthonormal,
      modalMassT: 1,
      participation,
      effectiveMassPct: (participation * participation * 100) / totalMass,
    };
  }) as [MdofMode, MdofMode];

  const zeta = input.dampingRatio;
  const q0: [number, number] = [0, 0];
  const qVel0: [number, number] = [0, 0];
  for (let i = 0; i < 2; i += 1) {
    const phi = modes[i]!.orthonormal;
    q0[i] = phi[0] * m1 * input.u1InitMm + phi[1] * m2 * input.u2InitMm;
  }

  const duration = CYCLES * modes[0]!.periodS;
  const points: MdofPoint[] = [];
  let maxU1 = 0;
  let maxU2 = 0;
  let maxDrift = 0;
  let maxShear = 0;
  for (let i = 0; i < POINTS; i += 1) {
    const t = (duration * i) / (POINTS - 1);
    let u1 = 0;
    let u2 = 0;
    for (let k = 0; k < 2; k += 1) {
      const mode = modes[k]!;
      const w = mode.omegaRadS;
      const wd = w * Math.sqrt(1 - zeta * zeta);
      const damp = Math.exp(-zeta * w * t);
      const q =
        damp * (q0[k]! * Math.cos(wd * t) + ((zeta * w * q0[k]! + qVel0[k]!) / wd) * Math.sin(wd * t));
      u1 += mode.orthonormal[0] * q;
      u2 += mode.orthonormal[1] * q;
    }
    const drift = u2 - u1;
    const shear = (k1 * u1) / 1000;
    maxU1 = Math.max(maxU1, Math.abs(u1));
    maxU2 = Math.max(maxU2, Math.abs(u2));
    maxDrift = Math.max(maxDrift, Math.abs(drift));
    maxShear = Math.max(maxShear, Math.abs(shear));
    points.push({ tS: t, u1Mm: u1, u2Mm: u2, driftMm: drift, baseShearKn: shear });
  }

  return {
    input,
    modes: modes as [MdofMode, MdofMode],
    durationS: duration,
    points,
    maxAbsU1Mm: maxU1,
    maxAbsU2Mm: maxU2,
    maxAbsDriftMm: maxDrift,
    maxAbsBaseShearKn: maxShear,
    totalMassT: totalMass,
  };
}
