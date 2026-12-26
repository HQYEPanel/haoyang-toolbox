/**
 * 梁内力图与挠度实验室（纯函数，Euler–Bernoulli 梁叠加法）：
 * - 支承形式：简支梁（simply-supported，左端铰支、右端滚动）与悬臂梁（cantilever，左端固定）；
 * - 荷载：跨内集中力 P（kN，位置 a，自左端量起，向下为正）与满跨均布荷载 w（kN/m，向下为正）；
 * - 抗弯刚度 EI（kN·m²）；剪力 V（kN）、弯矩 M（kN·m）按结构力学符号约定：
 *   简支梁下挠为正、跨中正弯矩（下侧受拉）；悬臂梁固定端负弯矩（上侧受拉），挠度仍以向下为正；
 * - 简支梁：RA = P(L−a)/L + wL/2，RB = Pa/L + wL/2；
 *   集中力挠度分段公式（a 左、b = L−a）：x ≤ a 时 v = P·b·x(L²−b²−x²)/(6LEI)；
 *   满跨均布：v = w·x(L³−2Lx²+x³)/(24EI)；
 * - 悬臂梁：固定端反力 R = P + wL，固端弯矩 M_A = Pa + wL²/2；
 *   集中力：x ≤ a 时 v = P·x²(3a−x)/(6EI)，x ≥ a 时 v = P·a²(3x−a)/(6EI)；
 *   满跨均布：v = w·x²(6L²−4Lx+x²)/(24EI)；
 * - 采样在集中力处生成左右两个极限点，以在剪力图与内力图中保留突变跳跃。
 */

export type BeamLabSupport = "simply-supported" | "cantilever";

export interface BeamLabInput {
  support: BeamLabSupport;
  /** 梁长 L（m，0.5–50） */
  length: number;
  /** 抗弯刚度 EI（kN·m²，10–1e10） */
  ei: number;
  /** 集中力 P（kN，0–2000，向下为正） */
  pointLoad: number;
  /** 集中力位置 a（m，0 ≤ a ≤ L，自左端量起） */
  pointPosition: number;
  /** 满跨均布荷载 w（kN/m，0–500，向下为正） */
  udl: number;
}

export interface BeamLabPoint {
  x: number;
  /** 剪力（kN） */
  shear: number;
  /** 弯矩（kN·m） */
  moment: number;
  /** 挠度（mm，向下为正） */
  deflectionMm: number;
}

export interface BeamLabExtreme {
  value: number;
  x: number;
}

export interface BeamLabResult {
  support: BeamLabSupport;
  length: number;
  ei: number;
  pointLoad: number;
  pointPosition: number;
  udl: number;
  reactions: {
    leftForce: number;
    rightForce: number;
    leftMoment: number;
    rightMoment: number;
  };
  points: BeamLabPoint[];
  /** 最大剪力（按绝对值选取，value 保留原符号） */
  maxShear: BeamLabExtreme;
  /** 最大弯矩（按绝对值选取，value 保留原符号） */
  maxMoment: BeamLabExtreme;
  /** 最大挠度（mm，按绝对值选取，向下为正） */
  maxDeflectionMm: BeamLabExtreme;
}

function validate(input: BeamLabInput): void {
  const { support, length, ei, pointLoad, pointPosition, udl } = input;
  if (support !== "simply-supported" && support !== "cantilever") throw new Error("input");
  const nums = [length, ei, pointLoad, pointPosition, udl];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (!(length >= 0.5 && length <= 50)) throw new Error("input");
  if (!(ei >= 10 && ei <= 1e10)) throw new Error("input");
  if (!(pointLoad >= 0 && pointLoad <= 2000)) throw new Error("input");
  if (!(udl >= 0 && udl <= 500)) throw new Error("input");
  if (!(pointPosition >= 0 && pointPosition <= length)) throw new Error("input");
}

interface Sample {
  x: number;
  withLoad: boolean;
}

function buildSamples(length: number, a: number): Sample[] {
  const out: Sample[] = [];
  const half = 120;
  if (a <= 0) {
    for (let i = 0; i <= 2 * half; i += 1) out.push({ x: (length * i) / (2 * half), withLoad: true });
    return out;
  }
  if (a >= length) {
    for (let i = 0; i <= 2 * half; i += 1) out.push({ x: (length * i) / (2 * half), withLoad: false });
    return out;
  }
  for (let i = 0; i <= half; i += 1) out.push({ x: (a * i) / half, withLoad: false });
  for (let i = 1; i <= half; i += 1) out.push({ x: a + ((length - a) * i) / half, withLoad: true });
  return out;
}

function deflectionAt(input: BeamLabInput, x: number): number {
  const { support, length: L, ei, pointLoad: P, pointPosition: a, udl: w } = input;
  if (support === "simply-supported") {
    let v = 0;
    if (P > 0) {
      const b = L - a;
      if (a <= 0) {
        v += 0;
      } else if (a >= L) {
        v += 0;
      } else if (x <= a) {
        v += (P * b * x * (L * L - b * b - x * x)) / (6 * L * ei);
      } else {
        const xr = L - x;
        v += (P * a * xr * (L * L - a * a - xr * xr)) / (6 * L * ei);
      }
    }
    v += (w * x * (L * L * L - 2 * L * x * x + x * x * x)) / (24 * ei);
    return v;
  }
  let v = 0;
  if (P > 0) {
    if (x <= a) v += (P * x * x * (3 * a - x)) / (6 * ei);
    else v += (P * a * a * (3 * x - a)) / (6 * ei);
  }
  v += (w * x * x * (6 * L * L - 4 * L * x + x * x)) / (24 * ei);
  return v;
}

/** 求解梁内力与挠度。 */
export function solveBeam(input: BeamLabInput): BeamLabResult {
  validate(input);
  const { support, length: L, pointLoad: P, pointPosition: a, udl: w } = input;
  const totalLoad = P + w * L;

  let leftForce: number;
  let rightForce: number;
  let leftMoment = 0;
  let rightMoment = 0;
  if (support === "simply-supported") {
    rightForce = (P * a) / L + (w * L) / 2;
    leftForce = totalLoad - rightForce;
  } else {
    leftForce = totalLoad;
    rightForce = 0;
    leftMoment = P * a + (w * L * L) / 2;
  }

  const samples = buildSamples(L, a);
  const points: BeamLabPoint[] = samples.map(({ x, withLoad }) => {
    const shear = leftForce - (withLoad ? P : 0) - w * x;
    let moment: number;
    if (support === "simply-supported") {
      moment = leftForce * x - P * Math.max(0, x - a) - (w * x * x) / 2;
    } else {
      const rightPart = (L - x) * (L - x);
      moment = -(P * Math.max(0, a - x) + (w * rightPart) / 2);
    }
    return { x, shear, moment, deflectionMm: deflectionAt(input, x) * 1000 };
  });

  let maxShear: BeamLabExtreme = { value: 0, x: 0 };
  let maxMoment: BeamLabExtreme = { value: 0, x: 0 };
  let maxDeflection: BeamLabExtreme = { value: 0, x: 0 };
  for (const p of points) {
    if (Math.abs(p.shear) > Math.abs(maxShear.value)) maxShear = { value: p.shear, x: p.x };
    if (Math.abs(p.moment) > Math.abs(maxMoment.value)) maxMoment = { value: p.moment, x: p.x };
    if (Math.abs(p.deflectionMm) > Math.abs(maxDeflection.value)) {
      maxDeflection = { value: p.deflectionMm, x: p.x };
    }
  }

  return {
    support,
    length: L,
    ei: input.ei,
    pointLoad: P,
    pointPosition: a,
    udl: w,
    reactions: { leftForce, rightForce, leftMoment, rightMoment },
    points,
    maxShear,
    maxMoment,
    maxDeflectionMm: maxDeflection,
  };
}

/** 指定截面 x 处的剪力、弯矩与挠度（用于读数或测试）。 */
export function beamAt(input: BeamLabInput, x: number, withPointLoad = true): BeamLabPoint {
  validate(input);
  if (!Number.isFinite(x) || x < 0 || x > input.length) throw new Error("input");
  const { support, length: L, pointLoad: P, pointPosition: a, udl: w } = input;
  let leftForce: number;
  if (support === "simply-supported") {
    const rightForce = (P * a) / L + (w * L) / 2;
    leftForce = P + w * L - rightForce;
  } else {
    leftForce = P + w * L;
  }
  const shear = leftForce - (withPointLoad ? P : 0) - w * x;
  const moment =
    support === "simply-supported"
      ? leftForce * x - P * Math.max(0, x - a) - (w * x * x) / 2
      : -(P * Math.max(0, a - x) + (w * (L - x) * (L - x)) / 2);
  return { x, shear, moment, deflectionMm: deflectionAt(input, x) * 1000 };
}
