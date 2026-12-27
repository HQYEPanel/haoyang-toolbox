/**
 * MOSFET 共源放大器实验室：分压偏置 NMOS 共源级（含源极电阻、旁路电容、沟道长度调制 λ）。
 * 直流工作点通过二分法求解服从平方律（饱和区）或变阻区（三极管区）的器件方程，
 * 输出工作区、Q 点、gm、ro、电压增益、输入/输出电阻、源电压增益、最大不失真摆幅及转移特性曲线。
 */

export const MOSFET_REGIONS = ["cutoff", "triode", "saturation"] as const;
export type MosfetRegion = (typeof MOSFET_REGIONS)[number];

export interface MosfetInput {
  /** 电源电压 VDD（V） */
  vdd: number;
  /** 阈值电压 Vth（V） */
  vth: number;
  /** 工艺跨导参数 kn' = μn·Cox（µA/V²） */
  knUaV2: number;
  /** 宽长比 W/L */
  wl: number;
  /** 上偏置电阻 R1（Ω） */
  r1: number;
  /** 下偏置电阻 R2（Ω） */
  r2: number;
  /** 漏极电阻 RD（Ω） */
  rd: number;
  /** 源极电阻 RS（Ω） */
  rs: number;
  /** 源极是否并联旁路电容 */
  bypassed: boolean;
  /** 沟道长度调制系数 λ（V⁻¹，0 表示忽略） */
  lambda: number;
  /** 信号源内阻 Rsig（Ω） */
  rsig: number;
  /** 负载电阻 RL（Ω） */
  rl: number;
}

export interface MosfetPoint {
  vgsV: number;
  idMa: number;
}

export interface MosfetResult {
  input: MosfetInput;
  region: MosfetRegion;
  /** 器件系数 K = 0.5·kn'·(W/L)（mA/V²） */
  kMaV2: number;
  vgV: number;
  vsV: number;
  vdV: number;
  vgsV: number;
  vdsV: number;
  vovV: number;
  idMa: number;
  /** 跨导 gm（mA/V） */
  gmMs: number | null;
  /** 输出电阻 ro（Ω），λ = 0 时为 null */
  roOhm: number | null;
  /** 电压增益 Av */
  voltageGain: number | null;
  /** 输入电阻（栅极偏置 R1∥R2） */
  inputOhm: number;
  /** 漏极输出电阻 RD∥ro */
  outputOhm: number | null;
  /** 源电压增益 Avs */
  sourceGain: number | null;
  /** 交流负载 RD∥RL（Ω） */
  acLoadOhm: number;
  /** 计入 ro 后的等效交流负载（Ω） */
  acLoadEffectiveOhm: number | null;
  dcShortCurrentMa: number;
  acShortCurrentMa: number | null;
  acCutoffV: number | null;
  /** 最大不失真峰值摆幅（V） */
  peakSwingV: number | null;
  /** 理想平方律转移特性 ID–VGS（0–VDD，81 点） */
  transferCurve: MosfetPoint[];
}

function validateMosfet(input: MosfetInput): void {
  const nums = [
    input.vdd,
    input.vth,
    input.knUaV2,
    input.wl,
    input.r1,
    input.r2,
    input.rd,
    input.rs,
    input.lambda,
    input.rsig,
    input.rl,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.vdd < 3 || input.vdd > 30) throw new Error("input");
  if (input.vth < 0.2 || input.vth > 3) throw new Error("input");
  if (input.knUaV2 < 50 || input.knUaV2 > 800) throw new Error("input");
  if (input.wl < 1 || input.wl > 200) throw new Error("input");
  if (input.r1 < 1000 || input.r1 > 1e7) throw new Error("input");
  if (input.r2 < 1000 || input.r2 > 1e7) throw new Error("input");
  if (input.rd < 100 || input.rd > 1e6) throw new Error("input");
  if (input.rs < 0 || input.rs > 1e4) throw new Error("input");
  if (input.lambda < 0 || input.lambda > 0.2) throw new Error("input");
  if (input.rsig < 0 || input.rsig > 1e6) throw new Error("input");
  if (input.rl < 100 || input.rl > 1e6) throw new Error("input");
}

/** 求解 NMOS 共源放大器工作点与小信号指标。 */
export function solveMosfet(input: MosfetInput): MosfetResult {
  validateMosfet(input);
  const K = 0.5 * input.knUaV2 * 1e-3 * input.wl; // mA/V²
  const vg = input.vdd * (input.r2 / (input.r1 + input.r2));
  const rsum = input.rd + input.rs;
  const idMax = (input.vdd / rsum) * 1000;

  const deviceCurrent = (idMa: number): number => {
    const vgs = vg - (idMa * input.rs) / 1000;
    const vds = input.vdd - ((idMa / 1000) * rsum);
    const vov = vgs - input.vth;
    if (vov <= 0 || vds <= 0) return 0;
    if (vds >= vov) return K * vov * vov * (1 + input.lambda * vds);
    return K * (2 * vov * vds - vds * vds) * (1 + input.lambda * vds);
  };

  let id: number;
  if (deviceCurrent(0) <= 0) {
    id = 0;
  } else {
    let lo = 0;
    let hi = idMax;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (deviceCurrent(mid) - mid > 0) lo = mid;
      else hi = mid;
    }
    id = (lo + hi) / 2;
  }

  const vs = (id * input.rs) / 1000;
  const vd = input.vdd - (id / 1000) * input.rd;
  const vgs = vg - vs;
  const vds = vd - vs;
  const vov = vgs - input.vth;
  let region: MosfetRegion = "saturation";
  if (id <= 0 || vov <= 0) region = "cutoff";
  else if (vds < vov) region = "triode";

  let gmMs: number | null = null;
  let roOhm: number | null = null;
  let voltageGain: number | null = null;
  let outputOhm: number | null = null;
  let sourceGain: number | null = null;
  let acLoadEffectiveOhm: number | null = null;
  let acShortCurrentMa: number | null = null;
  let acCutoffV: number | null = null;
  let peakSwingV: number | null = null;

  const acLoad = (input.rd * input.rl) / (input.rd + input.rl);
  const rin = (input.r1 * input.r2) / (input.r1 + input.r2);

  if (region === "saturation") {
    gmMs = 2 * K * vov * (1 + input.lambda * vds);
    if (input.lambda > 0) {
      roOhm = 1000 / (input.lambda * id);
    }
    const ro = roOhm;
    let rAc = acLoad;
    if (ro !== null) rAc = (rAc * ro) / (rAc + ro);
    acLoadEffectiveOhm = rAc;
    if (input.bypassed) {
      voltageGain = -(gmMs * 1e-3) * rAc;
    } else {
      voltageGain = -rAc / (1000 / gmMs + input.rs);
    }
    outputOhm = ro === null ? input.rd : (input.rd * ro) / (input.rd + ro);
    sourceGain = voltageGain * (rin / (rin + input.rsig));
    acCutoffV = vds + (id / 1000) * rAc;
    acShortCurrentMa = id + (vds / rAc) * 1000;
    peakSwingV = Math.min((id / 1000) * rAc, vds - vov);
  }

  const transferCurve: MosfetPoint[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const vgsAxis = (input.vdd * i) / 80;
    const over = vgsAxis - input.vth;
    transferCurve.push({ vgsV: vgsAxis, idMa: over > 0 ? K * over * over : 0 });
  }

  return {
    input,
    region,
    kMaV2: K,
    vgV: vg,
    vsV: vs,
    vdV: vd,
    vgsV: vgs,
    vdsV: vds,
    vovV: vov,
    idMa: id,
    gmMs,
    roOhm,
    voltageGain,
    inputOhm: rin,
    outputOhm,
    sourceGain,
    acLoadOhm: acLoad,
    acLoadEffectiveOhm,
    dcShortCurrentMa: idMax,
    acShortCurrentMa,
    acCutoffV,
    peakSwingV,
    transferCurve,
  };
}
