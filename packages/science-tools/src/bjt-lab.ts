/**
 * 分压偏置共射放大器实验室：
 * 计算静态工作点（V_B、I_C、V_CE）与工作区，小信号模型混频参数 gm、rπ、
 * 电压增益（含发射极负反馈与旁路电容）、输入/输出电阻、带源增益、最大不失真输出摆幅、
 * 交直流负载线，以及 β 变化对静态电流的影响。
 */

export const BJT_VT = 0.02585;

export interface BjtInput {
  /** 电源电压 Vcc（V） */
  vcc: number;
  /** 上偏置电阻 R1（Ω） */
  r1: number;
  /** 下偏置电阻 R2（Ω） */
  r2: number;
  /** 集电极电阻 Rc（Ω） */
  rc: number;
  /** 发射极电阻 Re（Ω） */
  re: number;
  /** 发射极是否并联旁路电容（true 时交流短路 Re） */
  bypassed: boolean;
  /** 电流放大系数 β */
  beta: number;
  /** 基极–发射极导通压降 V_BE（V） */
  vbe: number;
  /** 信号源内阻 Rs（Ω） */
  rs: number;
  /** 负载电阻 RL（Ω） */
  rl: number;
}

export type BjtRegion = "active" | "saturated" | "cutoff";

export interface BjtBetaPoint {
  beta: number;
  icMa: number;
  vceV: number;
}

export interface BjtResult {
  input: BjtInput;
  region: BjtRegion;
  /** 基极分压电位 V_B（V） */
  baseVoltageV: number;
  /** 偏置等效电阻 R1∥R2（Ω） */
  biasResistanceOhm: number;
  baseCurrentUa: number;
  collectorCurrentMa: number;
  emitterCurrentMa: number;
  emitterVoltageV: number;
  collectorVoltageV: number;
  vceV: number;
  /** 饱和判断阈值 V_CE,sat（V） */
  vceSatV: number;
  /** 交流负载电阻 Rc∥RL（Ω） */
  acLoadOhm: number;
  gmS: number | null;
  rpiOhm: number | null;
  /** 动态发射极电阻 r_e = V_T/I_E（Ω） */
  reDynamicOhm: number | null;
  /** 电压增益 Av = vo/vi */
  voltageGain: number | null;
  /** 输入电阻（含偏置电阻） */
  inputOhm: number | null;
  /** 输出电阻 */
  outputOhm: number | null;
  /** 带源内阻的电压增益 Avs */
  sourceGain: number | null;
  /** 电流增益 |Ai| = |Av|·Rin/RL */
  currentGain: number | null;
  /** 最大不失真输出电压峰值（V） */
  peakSwingV: number | null;
  /** 直流负载线：截止电压（V）与短路电流（mA） */
  dcCutoffV: number;
  dcShortCurrentMa: number;
  /** 交流负载线：截止电压（V）与短路电流（mA） */
  acCutoffV: number | null;
  acShortCurrentMa: number | null;
  /** β 在 0.5–1.8 倍范围内变化时静态电流曲线（27 点） */
  betaCurve: BjtBetaPoint[];
}

function solveQ(vin: BjtInput, beta: number): {
  baseCurrentUa: number;
  collectorCurrentMa: number;
  emitterCurrentMa: number;
  emitterVoltageV: number;
  collectorVoltageV: number;
  vceV: number;
  region: BjtRegion;
} {
  const vb = vin.vcc * (vin.r2 / (vin.r1 + vin.r2));
  const rbb = (vin.r1 * vin.r2) / (vin.r1 + vin.r2);
  const ib = (vb - vin.vbe) / (rbb + (beta + 1) * vin.re);
  if (!(ib > 0)) {
    return {
      baseCurrentUa: 0,
      collectorCurrentMa: 0,
      emitterCurrentMa: 0,
      emitterVoltageV: 0,
      collectorVoltageV: vin.vcc,
      vceV: vin.vcc,
      region: "cutoff",
    };
  }
  const ic = beta * ib;
  const ie = (beta + 1) * ib;
  const ve = ie * vin.re;
  const vc = vin.vcc - ic * vin.rc;
  const vceRaw = vc - ve;
  const vceSat = 0.2;
  if (vceRaw <= vceSat) {
    const icSat = (vin.vcc - vceSat) / (vin.rc + vin.re);
    const ibSat = icSat / beta;
    return {
      baseCurrentUa: ibSat * 1e6,
      collectorCurrentMa: icSat * 1000,
      emitterCurrentMa: (icSat + ibSat) * 1000,
      emitterVoltageV: (icSat + ibSat) * vin.re,
      collectorVoltageV: vin.vcc - icSat * vin.rc,
      vceV: vceSat,
      region: "saturated",
    };
  }
  return {
    baseCurrentUa: ib * 1e6,
    collectorCurrentMa: ic * 1000,
    emitterCurrentMa: ie * 1000,
    emitterVoltageV: ve,
    collectorVoltageV: vc,
    vceV: vceRaw,
    region: "active",
  };
}

function validateBjt(input: BjtInput): void {
  const nums = [input.vcc, input.r1, input.r2, input.rc, input.re, input.beta, input.vbe, input.rs, input.rl];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.vcc < 3 || input.vcc > 40) throw new Error("input");
  if (input.r1 < 1000 || input.r1 > 1e6) throw new Error("input");
  if (input.r2 < 1000 || input.r2 > 1e6) throw new Error("input");
  if (input.rc < 100 || input.rc > 1e5) throw new Error("input");
  if (input.re < 10 || input.re > 1e4) throw new Error("input");
  if (input.beta < 20 || input.beta > 500) throw new Error("input");
  if (input.vbe < 0.4 || input.vbe > 0.95) throw new Error("input");
  if (input.rs < 0 || input.rs > 1e5) throw new Error("input");
  if (input.rl < 100 || input.rl > 1e6) throw new Error("input");
}

/** 求解分压偏置共射放大电路的直流工作点与小信号指标。 */
export function solveBjt(input: BjtInput): BjtResult {
  validateBjt(input);
  const VCE_SAT = 0.2;
  const vb = input.vcc * (input.r2 / (input.r1 + input.r2));
  const rbb = (input.r1 * input.r2) / (input.r1 + input.r2);
  const q = solveQ(input, input.beta);
  const active = q.region === "active";

  const acLoad = (input.rc * input.rl) / (input.rc + input.rl);
  const dcCutoffV = input.vcc;
  const dcShortMa = (input.vcc / (input.rc + input.re)) * 1000;
  let acCutoffV: number | null = null;
  let acShortMa: number | null = null;
  let gmS: number | null = null;
  let rpi: number | null = null;
  let reDyn: number | null = null;
  let voltageGain: number | null = null;
  let inputOhm: number | null = null;
  let outputOhm: number | null = null;
  let sourceGain: number | null = null;
  let currentGain: number | null = null;
  let peakSwing: number | null = null;

  if (active) {
    const icA = q.collectorCurrentMa / 1000;
    const ieA = q.emitterCurrentMa / 1000;
    acCutoffV = q.vceV + icA * acLoad;
    acShortMa = (icA + q.vceV / acLoad) * 1000;
    gmS = icA / BJT_VT;
    rpi = input.beta / gmS;
    reDyn = BJT_VT / ieA;
    const reUnbypassed = input.bypassed ? 0 : input.re;
    voltageGain = -acLoad / (reDyn + reUnbypassed);
    const rpiOr = rpi ?? 0;
    const rinBase = rpiOr + (input.beta + 1) * reUnbypassed;
    inputOhm = (rbb * rinBase) / (rbb + rinBase);
    outputOhm = input.rc;
    sourceGain = voltageGain * (inputOhm / (inputOhm + input.rs));
    currentGain = Math.abs(voltageGain) * (inputOhm / input.rl);
    peakSwing = Math.min(icA * acLoad, q.vceV - VCE_SAT);
  }

  const betaCurve: BjtBetaPoint[] = [];
  for (let i = 0; i <= 26; i += 1) {
    const beta = input.beta * (0.5 + (1.3 * i) / 26);
    const bq = solveQ(input, beta);
    betaCurve.push({ beta, icMa: bq.collectorCurrentMa, vceV: bq.vceV });
  }

  return {
    input,
    region: q.region,
    baseVoltageV: vb,
    biasResistanceOhm: rbb,
    baseCurrentUa: q.baseCurrentUa,
    collectorCurrentMa: q.collectorCurrentMa,
    emitterCurrentMa: q.emitterCurrentMa,
    emitterVoltageV: q.emitterVoltageV,
    collectorVoltageV: q.collectorVoltageV,
    vceV: q.vceV,
    vceSatV: VCE_SAT,
    acLoadOhm: acLoad,
    gmS,
    rpiOhm: rpi,
    reDynamicOhm: reDyn,
    voltageGain,
    inputOhm,
    outputOhm,
    sourceGain,
    currentGain,
    peakSwingV: peakSwing,
    dcCutoffV,
    dcShortCurrentMa: dcShortMa,
    acCutoffV,
    acShortCurrentMa: acShortMa,
    betaCurve,
  };
}
