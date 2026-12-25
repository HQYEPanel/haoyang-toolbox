/** 寡核苷酸基本参数（纯函数）：碱基计数、GC%、Wallace Tm、单链分子量与质量-摩尔换算。 */

import { normalizeSequence } from "./dna";

export interface OligoStats {
  length: number;
  a: number;
  t: number;
  g: number;
  c: number;
  /** GC 含量（0–100 的百分数） */
  gcPercent: number;
  /** Wallace 规则 Tm（℃）= 2(A+T) + 4(G+C)，适用于约 14 nt 以内的短引物 */
  tmWallace: number;
  /** 单链 DNA 分子量（Da）= 313.21A + 304.2T + 329.21G + 289.18C − 61.96 */
  molecularWeight: number;
}

/** 统计一条寡核苷酸序列（空序列抛 "empty"，非法字符抛 "invalid"）。U 按 T 处理。 */
export function analyzeOligo(input: string): OligoStats {
  const seq = normalizeSequence(input);
  if (!seq) throw new Error("empty");
  let a = 0;
  let t = 0;
  let g = 0;
  let c = 0;
  for (const ch of seq) {
    if (ch === "A") a += 1;
    else if (ch === "T") t += 1;
    else if (ch === "G") g += 1;
    else if (ch === "C") c += 1;
  }
  const length = seq.length;
  return {
    length,
    a,
    t,
    g,
    c,
    gcPercent: ((g + c) / length) * 100,
    tmWallace: 2 * (a + t) + 4 * (g + c),
    molecularWeight: 313.21 * a + 304.2 * t + 329.21 * g + 289.18 * c - 61.96,
  };
}

export interface OligoMoles {
  /** 摩尔数（nmol） */
  nmol: number;
  /** 摩尔数（pmol） */
  pmol: number;
}

/** 由质量（ng）与分子量（Da）换算摩尔数：nmol = ng / (Da)；参数须为有限正数，否则抛 "input"。 */
export function molesFromMass(massNg: number, molecularWeight: number): OligoMoles {
  if (!Number.isFinite(massNg) || !Number.isFinite(molecularWeight) || massNg <= 0 || molecularWeight <= 0) {
    throw new Error("input");
  }
  const nmol = massNg / molecularWeight;
  const pmol = nmol * 1000;
  if (!Number.isFinite(nmol) || !Number.isFinite(pmol)) throw new Error("input");
  return { nmol, pmol };
}
