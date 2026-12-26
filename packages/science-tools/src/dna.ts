/** DNA/RNA 序列工具（纯函数）：序列归一化、反向互补与标准遗传密码读码框翻译。 */

const COMPLEMENT: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };

/** 标准遗传密码表（DNA 密码子 → 氨基酸单字母，终止密码子为 *）。 */
export const STANDARD_CODON_TABLE: Record<string, string> = {
  TTT: "F", TTC: "F", TTA: "L", TTG: "L",
  CTT: "L", CTC: "L", CTA: "L", CTG: "L",
  ATT: "I", ATC: "I", ATA: "I", ATG: "M",
  GTT: "V", GTC: "V", GTA: "V", GTG: "V",
  TCT: "S", TCC: "S", TCA: "S", TCG: "S",
  CCT: "P", CCC: "P", CCA: "P", CCG: "P",
  ACT: "T", ACC: "T", ACA: "T", ACG: "T",
  GCT: "A", GCC: "A", GCA: "A", GCG: "A",
  TAT: "Y", TAC: "Y", TAA: "*", TAG: "*",
  CAT: "H", CAC: "H", CAA: "Q", CAG: "Q",
  AAT: "N", AAC: "N", AAA: "K", AAG: "K",
  GAT: "D", GAC: "D", GAA: "E", GAG: "E",
  TGT: "C", TGC: "C", TGA: "*", TGG: "W",
  CGT: "R", CGC: "R", CGA: "R", CGG: "R",
  AGT: "S", AGC: "S", AGA: "R", AGG: "R",
  GGT: "G", GGC: "G", GGA: "G", GGG: "G",
};

/**
 * 归一化核酸序列：去掉空白与数字，转大写，U（RNA）按 T 处理；
 * 出现 A/C/G/T 以外的其他字符抛 "invalid"；纯空白/数字输入返回空串。
 */
export function normalizeSequence(input: string): string {
  const cleaned = input.replace(/[\s\d]/g, "").toUpperCase().replace(/U/g, "T");
  if (!cleaned) return "";
  if (!/^[ACGT]+$/.test(cleaned)) throw new Error("invalid");
  return cleaned;
}

/** 反向互补（按 5'→3' 写出的互补链）；空序列返回空串，非法字符抛 "invalid"。 */
export function reverseComplement(sequence: string): string {
  const seq = normalizeSequence(sequence);
  let out = "";
  for (let i = seq.length - 1; i >= 0; i -= 1) out += COMPLEMENT[seq[i]!] ?? "";
  return out;
}

/**
 * 单读码框翻译：从 frame（0/1/2）起每 3 个碱基取密码子，终止密码子输出 *，
 * 末尾不足 3 个碱基忽略。frame 非法抛 "input"，序列非法抛 "invalid"。
 */
export function translateFrame(sequence: string, frame = 0): string {
  const seq = normalizeSequence(sequence);
  if (!Number.isInteger(frame) || frame < 0 || frame > 2) throw new Error("input");
  let out = "";
  for (let i = frame; i + 3 <= seq.length; i += 3) {
    out += STANDARD_CODON_TABLE[seq.slice(i, i + 3)] ?? "X";
  }
  return out;
}

export interface DnaFrames {
  /** 正链 3 个读码框（+1、+2、+3） */
  forward: string[];
  /** 反向互补链 3 个读码框（−1、−2、−3） */
  reverse: string[];
  /** 反向互补序列 */
  revComp: string;
  /** 归一化后的正链序列 */
  sequence: string;
}

/** 正链与反链各 3 个读码框的翻译结果。 */
export function dnaFrames(sequence: string): DnaFrames {
  const seq = normalizeSequence(sequence);
  const revComp = reverseComplement(seq);
  return {
    forward: [translateFrame(seq, 0), translateFrame(seq, 1), translateFrame(seq, 2)],
    reverse: [translateFrame(revComp, 0), translateFrame(revComp, 1), translateFrame(revComp, 2)],
    revComp,
    sequence: seq,
  };
}
