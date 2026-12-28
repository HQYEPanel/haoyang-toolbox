/**
 * 运算放大器电路实验室：反相 / 同相 / 差分 / 仪表放大器四种拓扑。
 * 计算理想增益、有限开环增益下的实际闭环增益与增益误差、噪声增益与闭环带宽、
 * 信号频率处的带内衰减与输出幅度（含饱和限幅）、电阻容差引起的增益范围，
 * 差分/仪表拓扑给出最坏情况共模抑制比与共模输出误差，并生成开环/闭环幅频曲线。
 */

export const OPAMP_TOPOLOGIES = ["inverting", "noninverting", "difference", "instrumentation"] as const;
export type OpampTopology = (typeof OPAMP_TOPOLOGIES)[number];

export interface OpampInput {
  topology: OpampTopology;
  /** 输入电阻 R1（Ω）：反相/同相/差分拓扑使用 */
  r1Ohm: number;
  /** 反馈电阻 R2（Ω）：反相/同相/差分拓扑使用 */
  r2Ohm: number;
  /** 仪表放大器增益设置电阻 Rg（Ω） */
  rgOhm: number;
  /** 仪表放大器反馈电阻 Rf（Ω） */
  rfOhm: number;
  /** 开环直流增益（dB） */
  aolDb: number;
  /** 增益带宽积（Hz） */
  gbwHz: number;
  /** 电阻容差（%） */
  tolPct: number;
  /** 输出饱和摆幅（V） */
  vsatV: number;
  /** 输入信号幅度（mV） */
  vinMv: number;
  /** 信号频率（Hz） */
  freqHz: number;
  /** 共模电压（V），差分/仪表放大器使用 */
  vcmV: number;
}

export interface OpampBode {
  freqHz: number[];
  openLoopDb: number[];
  closedLoopDb: number[];
}

export interface OpampResult {
  input: OpampInput;
  /** 理想闭环增益（反相为负） */
  idealGain: number;
  /** 有限 Aol 下闭环增益（反相为负） */
  actualGain: number;
  /** 噪声增益 1 + R2/R1（仪表为 1 + 2Rf/Rg） */
  noiseGain: number;
  gainErrorPct: number;
  closedLoopBwHz: number;
  dominantPoleHz: number;
  loopGain: number;
  gainAtFreqMag: number;
  gainAtFreqDb: number;
  attenuationDb: number;
  openLoopDbAtFreq: number;
  outputAmpV: number;
  outputLimitV: number;
  clipped: boolean;
  headroomV: number;
  cmrrDb: number | null;
  cmrrLin: number | null;
  cmOutMv: number | null;
  tolGainMin: number;
  tolGainMax: number;
  bode: OpampBode;
}

function validateOpamp(input: OpampInput): void {
  if (!(OPAMP_TOPOLOGIES as readonly string[]).includes(input.topology)) throw new Error("input");
  const nums = [
    input.r1Ohm,
    input.r2Ohm,
    input.rgOhm,
    input.rfOhm,
    input.aolDb,
    input.gbwHz,
    input.tolPct,
    input.vsatV,
    input.vinMv,
    input.freqHz,
    input.vcmV,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.r1Ohm < 100 || input.r1Ohm > 1e7) throw new Error("input");
  if (input.r2Ohm < 100 || input.r2Ohm > 1e7) throw new Error("input");
  if (input.rgOhm < 100 || input.rgOhm > 1e7) throw new Error("input");
  if (input.rfOhm < 100 || input.rfOhm > 1e7) throw new Error("input");
  if (input.aolDb < 40 || input.aolDb > 140) throw new Error("input");
  if (input.gbwHz < 1e3 || input.gbwHz > 1e8) throw new Error("input");
  if (input.tolPct < 0 || input.tolPct > 5) throw new Error("input");
  if (input.vsatV < 1 || input.vsatV > 30) throw new Error("input");
  if (input.vinMv < 0.01 || input.vinMv > 10000) throw new Error("input");
  if (input.freqHz < 0.1 || input.freqHz > 1e8) throw new Error("input");
  if (input.vcmV < -20 || input.vcmV > 20) throw new Error("input");
}

/** 求解运放电路指标与幅频曲线。 */
export function solveOpamp(input: OpampInput): OpampResult {
  validateOpamp(input);
  const a0 = Math.pow(10, input.aolDb / 20);
  const eps = input.tolPct / 100;
  let idealGain = 0;
  let closedMag = 0;
  let noiseGain = 0;
  let cmrrLin: number | null = null;

  if (input.topology === "inverting" || input.topology === "noninverting" || input.topology === "difference") {
    const ratio = input.r2Ohm / input.r1Ohm;
    if (input.topology === "inverting") {
      idealGain = -ratio;
      noiseGain = 1 + ratio;
      closedMag = ratio / (1 + noiseGain / a0);
    } else if (input.topology === "noninverting") {
      idealGain = 1 + ratio;
      noiseGain = idealGain;
      closedMag = idealGain / (1 + noiseGain / a0);
    } else {
      idealGain = ratio;
      noiseGain = 1 + ratio;
      closedMag = idealGain / (1 + noiseGain / a0);
      if (eps > 0) {
        // 差分放大器四个电阻最坏失配：CMRR ≈ (1 + R2/R1) / (4ε)
        const adm = (4 * eps * ratio) / (1 + ratio);
        cmrrLin = idealGain / adm;
      }
    }
  } else {
    const ratio = input.rfOhm / input.rgOhm;
    idealGain = 1 + 2 * ratio;
    noiseGain = idealGain;
    closedMag = idealGain / (1 + noiseGain / a0);
    if (eps > 0) {
      // 仪表放大器第二级 1:1 差分最坏共模增益 2ε
      cmrrLin = idealGain / (2 * eps);
    }
  }
  const actualGain = input.topology === "inverting" ? -closedMag : closedMag;
  const idealMag = Math.abs(idealGain);
  const gainErrorPct = idealMag > 0 ? ((closedMag - idealMag) / idealMag) * 100 : 0;
  const closedLoopBwHz = input.gbwHz / noiseGain;
  const dominantPoleHz = input.gbwHz / a0;
  const loopGain = a0 / noiseGain;
  const fc = closedLoopBwHz;
  const gainAtFreqMag = closedMag / Math.sqrt(1 + Math.pow(input.freqHz / fc, 2));
  const gainAtFreqDb = 20 * Math.log10(gainAtFreqMag);
  const attenuationDb = 20 * Math.log10(gainAtFreqMag / closedMag);
  const openLoopDbAtFreq =
    input.aolDb - 10 * Math.log10(1 + Math.pow(input.freqHz / dominantPoleHz, 2));
  const outputAmpV = (input.vinMv / 1000) * gainAtFreqMag;
  const clipped = outputAmpV > input.vsatV;
  const headroomV = input.vsatV - outputAmpV;
  const cmrrDb = cmrrLin !== null ? 20 * Math.log10(cmrrLin) : null;
  const cmOutMv = cmrrLin !== null ? (Math.abs(input.vcmV) * idealMag * 1000) / cmrrLin : null;

  // 电阻容差最坏组合：比值项 R2/R1（或 2Rf/Rg）乘 (1±ε)/(1∓ε)，同相/仪表拓扑的常数 1 项不受容差影响
  const tol = eps;
  const lowFactor = (1 - tol) / (1 + tol);
  const highFactor = (1 + tol) / (1 - tol);
  let tolGainMin: number;
  let tolGainMax: number;
  if (input.topology === "inverting") {
    tolGainMin = -idealMag * highFactor;
    tolGainMax = -idealMag * lowFactor;
  } else if (input.topology === "noninverting") {
    const r = input.r2Ohm / input.r1Ohm;
    tolGainMin = 1 + r * lowFactor;
    tolGainMax = 1 + r * highFactor;
  } else if (input.topology === "difference") {
    tolGainMin = idealMag * lowFactor;
    tolGainMax = idealMag * highFactor;
  } else {
    const r = input.rfOhm / input.rgOhm;
    tolGainMin = 1 + 2 * r * lowFactor;
    tolGainMax = 1 + 2 * r * highFactor;
  }

  const fLo = Math.max(0.1, Math.min(fc, dominantPoleHz) / 100);
  const fHi = Math.min(1e10, Math.max(input.gbwHz * 10, input.freqHz * 10));
  const count = 121;
  const freqHz: number[] = [];
  const openLoopDb: number[] = [];
  const closedLoopDb: number[] = [];
  const l0 = Math.log10(fLo);
  const l1 = Math.log10(fHi);
  const idealClosedMag = idealMag > 0 ? idealMag : 1;
  for (let i = 0; i < count; i += 1) {
    const f = Math.pow(10, l0 + ((l1 - l0) * i) / (count - 1));
    freqHz.push(f);
    openLoopDb.push(input.aolDb - 10 * Math.log10(1 + Math.pow(f / dominantPoleHz, 2)));
    closedLoopDb.push(20 * Math.log10(idealClosedMag / Math.sqrt(1 + Math.pow(f / fc, 2))));
  }

  return {
    input,
    idealGain,
    actualGain,
    noiseGain,
    gainErrorPct,
    closedLoopBwHz,
    dominantPoleHz,
    loopGain,
    gainAtFreqMag,
    gainAtFreqDb,
    attenuationDb,
    openLoopDbAtFreq,
    outputAmpV,
    outputLimitV: input.vsatV,
    clipped,
    headroomV,
    cmrrDb,
    cmrrLin,
    cmOutMv,
    tolGainMin,
    tolGainMax,
    bode: { freqHz, openLoopDb, closedLoopDb },
  };
}
