/** 密码子使用频数统计（纯函数）：固定 +1 正向阅读框，统计 64 种密码子的出现次数。 */

import { normalizeSequence, STANDARD_CODON_TABLE } from "./dna";

export interface CodonCountEntry {
  /** 密码子（DNA 写法，T 而非 U） */
  codon: string;
  /** 对应氨基酸单字母（终止密码子为 *） */
  aminoAcid: string;
  count: number;
  /** 占全部完整密码子的百分比（0–100） */
  percent: number;
}

export interface CodonCountResult {
  /** 64 个密码子按标准密码表顺序（T、C、A、G 依次展开三个碱基） */
  entries: CodonCountEntry[];
  totalCodons: number;
  uniqueCodons: number;
  stopCodons: number;
  /** 末尾不足 3 个碱基而未被计入的碱基数（0–2） */
  trailingBases: number;
  /** 出现次数最多的前三个密码子（次数降序、同次数按表顺序） */
  top: CodonCountEntry[];
}

const BASES = ["T", "C", "A", "G"] as const;

/** 标准密码表顺序的 64 个 DNA 密码子。 */
export const CODON_ORDER: readonly string[] = BASES.flatMap((first) =>
  BASES.flatMap((second) => BASES.map((third) => `${first}${second}${third}`))
);

/**
 * 统计固定 +1 阅读框中 64 种密码子的出现次数。
 * 规则：空白与数字忽略、小写转大写、U 按 T 处理；末尾不足 3 个碱基忽略并记入 trailingBases。
 * 空序列抛 "empty"、非法字符抛 "invalid"、不足 3 个碱基（无完整密码子）抛 "input"。
 */
export function countCodons(input: string): CodonCountResult {
  const seq = normalizeSequence(input);
  if (!seq) throw new Error("empty");
  const totalCodons = Math.floor(seq.length / 3);
  if (totalCodons === 0) throw new Error("input");
  const counts = new Map<string, number>();
  for (let i = 0; i + 3 <= seq.length; i += 3) {
    const codon = seq.slice(i, i + 3);
    counts.set(codon, (counts.get(codon) ?? 0) + 1);
  }
  let stopCodons = 0;
  const entries: CodonCountEntry[] = CODON_ORDER.map((codon) => {
    const count = counts.get(codon) ?? 0;
    const aminoAcid = STANDARD_CODON_TABLE[codon] ?? "X";
    if (aminoAcid === "*") stopCodons += count;
    return { codon, aminoAcid, count, percent: (count / totalCodons) * 100 };
  });
  const uniqueCodons = entries.filter((entry) => entry.count > 0).length;
  const top = entries
    .filter((entry) => entry.count > 0)
    .slice()
    .sort((a, b) => b.count - a.count || CODON_ORDER.indexOf(a.codon) - CODON_ORDER.indexOf(b.codon))
    .slice(0, 3);
  return {
    entries,
    totalCodons,
    uniqueCodons,
    stopCodons,
    trailingBases: seq.length - totalCodons * 3,
    top,
  };
}
