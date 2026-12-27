/**
 * 信号检测与 ROC 实验室：高斯白噪声中已知信号的匹配滤波检测。
 * 单脉冲 E/N0 经 N 脉冲相干积累后阵列信噪比提高 10·log10(N) dB，
 * 检波统计量偏移 d' = sqrt(2·N·E/N0)；给定虚警概率 Pfa 求门限 γ 与检测概率 Pd，
 * 并输出 ROC 曲线、Pd–SNR 曲线与 AUC。
 */

import { normalCdf, normalQuantile } from "./statistics";

export interface DetectionInput {
  /** 单脉冲匹配滤波输出信噪比 E/N0（dB，−20–40） */
  singleSnrDb: number;
  /** 相干积累脉冲数 N（1–200 整数） */
  pulses: number;
  /** 目标虚警概率 Pfa（1e-6–0.2） */
  pfa: number;
}

export interface RocPoint {
  pfa: number;
  pd: number;
}

export interface PdCurvePoint {
  singleSnrDb: number;
  pd: number;
}

export interface DetectionResult {
  input: DetectionInput;
  /** 相干积累处理增益 10·log10(N)（dB） */
  integrationGainDb: number;
  /** 阵列等效信噪比（dB） */
  arraySnrDb: number;
  /** 检测指数 d' = sqrt(2·N·E/N0) */
  dPrime: number;
  /** 检测门限 γ = Φ⁻¹(1 − Pfa) */
  threshold: number;
  pfa: number;
  pd: number;
  missProb: number;
  /** 达到 Pd=0.9 时所需单脉冲 E/N0（dB） */
  requiredSnrDbFor90: number;
  /** ROC 曲线（Pfa 0→1，143 点） */
  roc: RocPoint[];
  /** ROC 曲线下面积 */
  rocAuc: number;
  /** 给定 Pfa 下 Pd 随单脉冲信噪比变化（−10–30 dB，81 点） */
  pdCurve: PdCurvePoint[];
}

function validateDetection(input: DetectionInput): void {
  if (!Number.isFinite(input.singleSnrDb) || !Number.isFinite(input.pulses) || !Number.isFinite(input.pfa)) {
    throw new Error("input");
  }
  if (input.singleSnrDb < -20 || input.singleSnrDb > 40) throw new Error("input");
  if (!Number.isInteger(input.pulses) || input.pulses < 1 || input.pulses > 200) throw new Error("input");
  if (input.pfa < 1e-6 || input.pfa > 0.2) throw new Error("input");
}

function qFunc(x: number): number {
  return 1 - normalCdf(x);
}

/** 求解给定虚警概率下的相干检测性能。 */
export function solveDetection(input: DetectionInput): DetectionResult {
  validateDetection(input);
  const N = input.pulses;
  const snrLinear = Math.pow(10, input.singleSnrDb / 10);
  const integrationGainDb = 10 * Math.log10(N);
  const arraySnrDb = input.singleSnrDb + integrationGainDb;
  const dPrime = Math.sqrt(2 * N * snrLinear);
  const threshold = -normalQuantile(input.pfa);
  const pfa = qFunc(threshold);
  const pd = normalCdf(dPrime - threshold);
  const missProb = 1 - pd;

  const z90 = normalQuantile(0.9);
  const dReq = threshold + z90;
  const snrReqLinear = (dReq * dReq) / (2 * N);
  const requiredSnrDbFor90 = 10 * Math.log10(snrReqLinear);

  // ROC：门限从 8 降到 −6，Pfa 与 Pd 单调上升；两端补 (0,0)、(1,1) 便于梯形积分
  const roc: RocPoint[] = [{ pfa: 0, pd: 0 }];
  for (let i = 0; i <= 140; i += 1) {
    const t = 8 - (14 * i) / 140;
    roc.push({ pfa: qFunc(t), pd: normalCdf(dPrime - t) });
  }
  roc.push({ pfa: 1, pd: 1 });
  let auc = 0;
  for (let i = 1; i < roc.length; i += 1) {
    const a = roc[i - 1]!;
    const b = roc[i]!;
    auc += ((b.pfa - a.pfa) * (a.pd + b.pd)) / 2;
  }

  const pdCurve: PdCurvePoint[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const snrDb = -10 + (40 * i) / 80;
    const d = Math.sqrt(2 * N * Math.pow(10, snrDb / 10));
    pdCurve.push({ singleSnrDb: snrDb, pd: normalCdf(d - threshold) });
  }

  return {
    input,
    integrationGainDb,
    arraySnrDb,
    dPrime,
    threshold,
    pfa,
    pd,
    missProb,
    requiredSnrDbFor90,
    roc,
    rocAuc: auc,
    pdCurve,
  };
}
