/**
 * 热力学空气标准循环实验室：Brayton（燃气轮机）、Otto（点燃式）与 Diesel（压燃式）循环。
 * 给定入口状态、压缩比/压比、最高温度/截止比与工质 cp、γ，输出四状态点、吸放热、净功、热效率、
 * 背功比以及 p–v、T–s 图采样点。
 */

export const THERMO_CYCLES = ["brayton", "otto", "diesel"] as const;
export type ThermoCycle = (typeof THERMO_CYCLES)[number];

export interface CycleInput {
  cycle: ThermoCycle;
  /** 压缩比 r = v1/v2（Otto、Diesel，3–30） */
  compressionRatio: number;
  /** 压比 rp = P2/P1（Brayton，2–40） */
  pressureRatio: number;
  /** 截止比 rc = v3/v2（Diesel，1.2–4） */
  cutoffRatio: number;
  /** 最高循环温度 T3 或 Tmax（K） */
  maxTempK: number;
  /** 入口温度 T1（K） */
  t1K: number;
  /** 入口压力 P1（kPa） */
  p1K: number;
  /** 比热比 γ = cp/cv */
  gamma: number;
  /** 定压比热 cp（kJ/(kg·K)） */
  cp: number;
}

export interface CycleState {
  label: string;
  tK: number;
  pKpa: number;
  vM3Kg: number;
  sKjKgK: number;
}

export interface CycleCurvePoint {
  vM3Kg?: number;
  pKpa?: number;
  tK?: number;
  sKjKgK?: number;
}

export interface CycleResult {
  cycle: ThermoCycle;
  gamma: number;
  cp: number;
  cv: number;
  gasConstant: number;
  t1K: number;
  p1K: number;
  compressionRatio: number | null;
  pressureRatio: number | null;
  cutoffRatio: number | null;
  states: CycleState[];
  qInKjKg: number;
  qOutKjKg: number;
  wNetKjKg: number;
  wCompKjKg: number;
  wExpandKjKg: number;
  /** 背功比 w_comp / w_expand */
  backWorkRatio: number;
  thermalEfficiency: number;
  /** 热效率（%） */
  efficiencyPct: number;
  pvPath: { vM3Kg: number; pKpa: number }[];
  tsPath: { sKjKgK: number; tK: number }[];
  /** p–v 绘图范围 */
  vRange: [number, number];
  pRange: [number, number];
  /** T–s 绘图范围 */
  sRange: [number, number];
  tRange: [number, number];
}

function validateInput(input: CycleInput): void {
  if (!THERMO_CYCLES.includes(input.cycle)) throw new Error("input");
  const nums = [
    input.t1K,
    input.p1K,
    input.gamma,
    input.cp,
    input.maxTempK,
    input.compressionRatio,
    input.pressureRatio,
    input.cutoffRatio,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.t1K < 250 || input.t1K > 350) throw new Error("input");
  if (input.p1K < 50 || input.p1K > 150) throw new Error("input");
  if (input.gamma < 1.2 || input.gamma > 1.45) throw new Error("input");
  if (input.cp < 0.9 || input.cp > 1.2) throw new Error("input");
  if (input.maxTempK < 800 || input.maxTempK > 3000) throw new Error("input");
  if (input.cycle === "otto") {
    if (input.compressionRatio < 4 || input.compressionRatio > 16) throw new Error("input");
  } else if (input.cycle === "diesel") {
    if (input.compressionRatio < 4 || input.compressionRatio > 24) throw new Error("input");
    if (input.cutoffRatio < 1.2 || input.cutoffRatio > 4) throw new Error("input");
  } else {
    if (input.pressureRatio < 2 || input.pressureRatio > 40) throw new Error("input");
  }
}

/** 求解空气标准热力循环的状态点、性能指标与 p–v / T–s 路径。 */
export function solveCycle(input: CycleInput): CycleResult {
  validateInput(input);
  const gamma = input.gamma;
  const cp = input.cp;
  const cv = cp / gamma;
  const R = cp - cv;
  const T1 = input.t1K;
  const P1 = input.p1K;
  const v1 = (R * T1) / P1;
  const sAt = (t: number, p: number): number =>
    cp * Math.log(t / T1) - R * Math.log(p / P1);

  let T2: number;
  let P2: number;
  let T3: number;
  let P3: number;
  let T4: number;
  let P4: number;
  let v2: number;
  let v3: number;
  let v4: number;
  let compressionRatio: number | null = null;
  let pressureRatio: number | null = null;
  let cutoffRatio: number | null = null;
  let qIn: number;
  let qOut: number;
  let wComp: number;
  let wExpand: number;
  const pvPath: { vM3Kg: number; pKpa: number }[] = [];
  const tsPath: { sKjKgK: number; tK: number }[] = [];

  const addIsentropic = (
    start: { v: number; p: number },
    end: { v: number; p: number },
    steps: number,
  ): void => {
    for (let i = 0; i <= steps; i += 1) {
      const frac = i / steps;
      const v = start.v + (end.v - start.v) * frac;
      const p = start.p * Math.pow(start.v / v, gamma);
      pvPath.push({ vM3Kg: v, pKpa: p });
    }
  };

  if (input.cycle === "brayton") {
    const rp = input.pressureRatio;
    pressureRatio = rp;
    const expo = (gamma - 1) / gamma;
    T2 = T1 * Math.pow(rp, expo);
    P2 = P1 * rp;
    T3 = input.maxTempK;
    if (T3 <= T2) throw new Error("input");
    P3 = P2;
    T4 = T3 / Math.pow(rp, expo);
    P4 = P1;
    v2 = (R * T2) / P2;
    v3 = (R * T3) / P3;
    v4 = (R * T4) / P4;
    qIn = cp * (T3 - T2);
    qOut = cp * (T4 - T1);
    wComp = cp * (T2 - T1);
    wExpand = cp * (T3 - T4);
    addIsentropic({ v: v1, p: P1 }, { v: v2, p: P2 }, 24);
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const p = P2 + (P3 - P2) * frac;
      const t = T2 + (T3 - T2) * frac;
      pvPath.push({ vM3Kg: (R * t) / p, pKpa: p });
    }
    addIsentropic({ v: v3, p: P3 }, { v: v4, p: P4 }, 24);
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const p = P4 + (P1 - P4) * frac;
      const t = T4 + (T1 - T4) * frac;
      pvPath.push({ vM3Kg: (R * t) / p, pKpa: p });
    }
    const s2 = 0;
    tsPath.push({ sKjKgK: 0, tK: T1 }, { sKjKgK: s2, tK: T2 });
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const t = T2 + (T3 - T2) * frac;
      tsPath.push({ sKjKgK: s2 + cp * Math.log(t / T2), tK: t });
    }
    const s3 = s2 + cp * Math.log(T3 / T2);
    tsPath.push({ sKjKgK: s3, tK: T4 });
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const t = T4 + (T1 - T4) * frac;
      tsPath.push({ sKjKgK: s3 + cp * Math.log(t / T4), tK: t });
    }
  } else if (input.cycle === "otto") {
    const r = input.compressionRatio;
    compressionRatio = r;
    T2 = T1 * Math.pow(r, gamma - 1);
    P2 = P1 * Math.pow(r, gamma);
    T3 = input.maxTempK;
    if (T3 <= T2) throw new Error("input");
    P3 = P2 * (T3 / T2);
    T4 = T3 / Math.pow(r, gamma - 1);
    P4 = P1 * (T4 / T1);
    v2 = v1 / r;
    v3 = v2;
    v4 = v1;
    qIn = cv * (T3 - T2);
    qOut = cv * (T4 - T1);
    wComp = cv * (T2 - T1);
    wExpand = cv * (T3 - T4);
    addIsentropic({ v: v1, p: P1 }, { v: v2, p: P2 }, 24);
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      pvPath.push({ vM3Kg: v2, pKpa: P2 + (P3 - P2) * frac });
    }
    addIsentropic({ v: v3, p: P3 }, { v: v4, p: P4 }, 24);
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      pvPath.push({ vM3Kg: v1, pKpa: P4 + (P1 - P4) * frac });
    }
    const s2 = 0;
    tsPath.push({ sKjKgK: 0, tK: T1 }, { sKjKgK: s2, tK: T2 });
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const t = T2 + (T3 - T2) * frac;
      tsPath.push({ sKjKgK: s2 + cv * Math.log(t / T2), tK: t });
    }
    const s3 = s2 + cv * Math.log(T3 / T2);
    tsPath.push({ sKjKgK: s3, tK: T4 });
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const t = T4 + (T1 - T4) * frac;
      tsPath.push({ sKjKgK: s3 + cv * Math.log(t / T4), tK: t });
    }
  } else {
    const r = input.compressionRatio;
    const rc = input.cutoffRatio;
    compressionRatio = r;
    cutoffRatio = rc;
    T2 = T1 * Math.pow(r, gamma - 1);
    P2 = P1 * Math.pow(r, gamma);
    T3 = T2 * rc;
    if (T3 > 3500) throw new Error("input");
    P3 = P2;
    T4 = T3 * Math.pow(rc / r, gamma - 1);
    // 4→1 为等容放热，V4 = V1，故 P4 = P1·rc^γ（而非 P1）
    P4 = P1 * Math.pow(rc, gamma);
    v2 = v1 / r;
    v3 = rc * v2;
    v4 = v1;
    qIn = cp * (T3 - T2);
    qOut = cv * (T4 - T1);
    wComp = cv * (T2 - T1);
    wExpand = cv * (T3 - T4);
    addIsentropic({ v: v1, p: P1 }, { v: v2, p: P2 }, 24);
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const v = v2 + (v3 - v2) * frac;
      pvPath.push({ vM3Kg: v, pKpa: P2 });
    }
    addIsentropic({ v: v3, p: P3 }, { v: v4, p: P4 }, 24);
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      pvPath.push({ vM3Kg: v1, pKpa: P4 + (P1 - P4) * frac });
    }
    const s2 = 0;
    tsPath.push({ sKjKgK: 0, tK: T1 }, { sKjKgK: s2, tK: T2 });
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const t = T2 + (T3 - T2) * frac;
      tsPath.push({ sKjKgK: s2 + cp * Math.log(t / T2), tK: t });
    }
    const s3 = s2 + cp * Math.log(T3 / T2);
    tsPath.push({ sKjKgK: s3, tK: T4 });
    for (let i = 1; i <= 24; i += 1) {
      const frac = i / 24;
      const t = T4 + (T1 - T4) * frac;
      tsPath.push({ sKjKgK: s3 + cv * Math.log(t / T4), tK: t });
    }
  }

  const states: CycleState[] = [
    { label: "1", tK: T1, pKpa: P1, vM3Kg: v1, sKjKgK: 0 },
    { label: "2", tK: T2, pKpa: P2, vM3Kg: v2, sKjKgK: 0 },
    { label: "3", tK: T3, pKpa: P3, vM3Kg: v3, sKjKgK: sAt(T3, P3) },
    { label: "4", tK: T4, pKpa: P4, vM3Kg: v4, sKjKgK: sAt(T4, P4) },
  ];
  const wNet = qIn - qOut;
  const thermalEfficiency = wNet / qIn;

  const vs = states.map((s) => s.vM3Kg);
  const ps = states.map((s) => s.pKpa);
  const ss = states.map((s) => s.sKjKgK);
  const ts = states.map((s) => s.tK);
  const padRange = (min: number, max: number, padFrac: number): [number, number] => {
    const span = Math.max(1e-9, max - min);
    return [min - span * padFrac, max + span * padFrac];
  };

  const vr = padRange(Math.min(...vs), Math.max(...vs), 0.12);
  const pr = padRange(Math.min(...ps), Math.max(...ps), 0.12);
  const sr = padRange(Math.min(...ss), Math.max(...ss), 0.12);
  const tr = padRange(Math.min(...ts), Math.max(...ts), 0.1);
  return {
    cycle: input.cycle,
    gamma,
    cp,
    cv,
    gasConstant: R,
    t1K: T1,
    p1K: P1,
    compressionRatio,
    pressureRatio,
    cutoffRatio,
    states,
    qInKjKg: qIn,
    qOutKjKg: qOut,
    wNetKjKg: wNet,
    wCompKjKg: wComp,
    wExpandKjKg: wExpand,
    backWorkRatio: wComp / wExpand,
    thermalEfficiency,
    efficiencyPct: thermalEfficiency * 100,
    pvPath,
    tsPath,
    vRange: [Math.max(0, vr[0]), vr[1]],
    pRange: [Math.max(0, pr[0]), pr[1]],
    sRange: sr,
    tRange: [Math.max(0, tr[0]), tr[1]],
  };
}
