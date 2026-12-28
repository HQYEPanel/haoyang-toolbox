/**
 * 对称分量与短路电流实验室。
 * 已知正序/负序/零序网络阻抗（R + jX）与故障前相电压，按对称分量法计算
 * 单相接地、两相短路、两相接地与三相短路四种故障的各序电流、三相电流与
 * 故障点三相电压（以 A 相电源为参考相量，a = 1∠120°）。
 */

export const FAULT_TYPES = ["single", "lineLine", "doubleLineGround", "threePhase"] as const;
export type FaultType = (typeof FAULT_TYPES)[number];

export interface Phasor {
  /** 有效值 */
  mag: number;
  /** 相角（deg，−180 至 180） */
  angDeg: number;
}

export interface SymCompInput {
  faultType: FaultType;
  /** 故障前 A 相电压（kV，有效值） */
  prefaultVoltageKv: number;
  /** 正序阻抗 R1、X1（Ω） */
  r1Ohm: number;
  x1Ohm: number;
  r2Ohm: number;
  x2Ohm: number;
  r0Ohm: number;
  x0Ohm: number;
}

export interface SymCompResult {
  input: SymCompInput;
  /** 各序电流（kA） */
  i0: Phasor;
  i1: Phasor;
  i2: Phasor;
  /** 三相故障电流（kA） */
  ia: Phasor;
  ib: Phasor;
  ic: Phasor;
  /** 故障点三相对地电压（kV） */
  va: Phasor;
  vb: Phasor;
  vc: Phasor;
  /** 三相电流中最大有效值（kA） */
  maxCurrentKa: number;
  /** 故障类型名称键：single / lineLine / doubleLineGround / threePhase */
  phaseLabel: string;
}

interface C {
  re: number;
  im: number;
}

const c = (re: number, im: number): C => ({ re, im });
const cAdd = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a: C, b: C): C => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cDiv = (a: C, b: C): C => {
  const den = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / den, im: (a.im * b.re - a.re * b.im) / den };
};
const cAbs = (a: C): number => Math.hypot(a.re, a.im);
const cScale = (a: C, k: number): C => ({ re: a.re * k, im: a.im * k });

function phasor(z: C): Phasor {
  const mag = cAbs(z);
  let ang = (Math.atan2(z.im, z.re) * 180) / Math.PI;
  if (Math.abs(mag) < 1e-12) ang = 0;
  if (ang <= -180 + 1e-9) ang = 180;
  return { mag, angDeg: ang };
}

/** a = 1∠120°，a² = 1∠240° */
const A_OP: C = { re: -0.5, im: Math.sqrt(3) / 2 };
const A2_OP: C = { re: -0.5, im: -Math.sqrt(3) / 2 };

function combineSeq(i0: C, i1: C, i2: C): { a: C; b: C; c: C } {
  return {
    a: cAdd(cAdd(i0, i1), i2),
    b: cAdd(cAdd(i0, cMul(A2_OP, i1)), cMul(A_OP, i2)),
    c: cAdd(cAdd(i0, cMul(A_OP, i1)), cMul(A2_OP, i2)),
  };
}

export function solveSymComp(input: SymCompInput): SymCompResult {
  const { faultType, prefaultVoltageKv, r1Ohm, x1Ohm, r2Ohm, x2Ohm, r0Ohm, x0Ohm } = input;
  if (!(FAULT_TYPES as readonly string[]).includes(faultType)) throw new Error("input");
  const nums = [prefaultVoltageKv, r1Ohm, x1Ohm, r2Ohm, x2Ohm, r0Ohm, x0Ohm];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (prefaultVoltageKv < 0.1 || prefaultVoltageKv > 500) throw new Error("input");
  for (const [r, x] of [
    [r1Ohm, x1Ohm],
    [r2Ohm, x2Ohm],
    [r0Ohm, x0Ohm],
  ]) {
    if (r! < 0 || r! > 200 || x! < 0.001 || x! > 200) throw new Error("input");
  }

  const E = c(prefaultVoltageKv, 0);
  const Z1 = c(r1Ohm, x1Ohm);
  const Z2 = c(r2Ohm, x2Ohm);
  const Z0 = c(r0Ohm, x0Ohm);

  let i1 = c(0, 0);
  let i2 = c(0, 0);
  let i0 = c(0, 0);

  if (faultType === "threePhase") {
    i1 = cDiv(E, Z1);
    i2 = c(0, 0);
    i0 = c(0, 0);
  } else if (faultType === "single") {
    const zsum = cAdd(cAdd(Z1, Z2), Z0);
    i1 = cDiv(E, zsum);
    i2 = i1;
    i0 = i1;
  } else if (faultType === "lineLine") {
    i1 = cDiv(E, cAdd(Z1, Z2));
    i2 = cScale(i1, -1);
    i0 = c(0, 0);
  } else {
    // 两相接地 B-C-G：Z2 与 Z0 并联
    const zPar = cDiv(cMul(Z2, Z0), cAdd(Z2, Z0));
    i1 = cDiv(E, cAdd(Z1, zPar));
    const denom = cAdd(Z2, Z0);
    i2 = cScale(cMul(i1, cDiv(Z0, denom)), -1);
    i0 = cScale(cMul(i1, cDiv(Z2, denom)), -1);
  }

  const iabc = combineSeq(i0, i1, i2);
  // 故障点序电压：V1 = E − I1·Z1，V2 = −I2·Z2，V0 = −I0·Z0
  const v1 = cSub(E, cMul(i1, Z1));
  const v2 = cScale(cMul(i2, Z2), -1);
  const v0 = cScale(cMul(i0, Z0), -1);
  const vabc = combineSeq(v0, v1, v2);

  const ia = phasor(iabc.a);
  const ib = phasor(iabc.b);
  const ic = phasor(iabc.c);

  return {
    input,
    i0: phasor(i0),
    i1: phasor(i1),
    i2: phasor(i2),
    ia,
    ib,
    ic,
    va: phasor(vabc.a),
    vb: phasor(vabc.b),
    vc: phasor(vabc.c),
    maxCurrentKa: Math.max(ia.mag, ib.mag, ic.mag),
    phaseLabel: faultType,
  };
}
