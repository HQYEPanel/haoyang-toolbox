/** 生物学类公式计算器（Phred 质量、汉明距离、测序深度、核苷酸组成）。 */

import { ensureFinite, inputNumber, inputText, requireNonNegative, requirePositive, type FormulaSpec } from "./formula-core";

export const PHRED_ERROR_SPEC: FormulaSpec = {
  id: "phred-error",
  fields: [{ key: "q", defaultValue: "30" }],
  outputs: [
    { key: "errorProb" },
    { key: "accuracyPercent", unit: "%" },
  ],
  compute: (raw) => {
    const q = inputNumber(raw, "q");
    if (q < 0 || q > 200) throw new Error("input");
    const errorProb = Math.pow(10, -q / 10);
    const accuracyPercent = (1 - errorProb) * 100;
    ensureFinite(errorProb, accuracyPercent);
    return { errorProb, accuracyPercent };
  },
};

export const HAMMING_DISTANCE_SPEC: FormulaSpec = {
  id: "hamming-distance",
  fields: [
    { key: "a", defaultValue: "ACGTACGT", kind: "text" },
    { key: "b", defaultValue: "ACGAACGT", kind: "text" },
  ],
  outputs: [
    { key: "distance", format: "integer" },
    { key: "identityPercent", unit: "%" },
  ],
  compute: (raw) => {
    const a = inputText(raw, "a");
    const b = inputText(raw, "b");
    if (a.length !== b.length) throw new Error("input");
    let distance = 0;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) distance += 1;
    }
    const identityPercent = (1 - distance / a.length) * 100;
    ensureFinite(identityPercent);
    return { distance, identityPercent };
  },
};

export const SEQUENCING_COVERAGE_SPEC: FormulaSpec = {
  id: "sequencing-coverage",
  fields: [
    { key: "reads", defaultValue: "1000000" },
    { key: "readLength", defaultValue: "150" },
    { key: "genomeSize", defaultValue: "4600000" },
  ],
  outputs: [
    { key: "depth", unit: "×" },
    { key: "totalMb", unit: "Mb" },
  ],
  compute: (raw) => {
    const reads = inputNumber(raw, "reads");
    const readLength = inputNumber(raw, "readLength");
    const genomeSize = inputNumber(raw, "genomeSize");
    requireNonNegative(reads);
    requirePositive(readLength, genomeSize);
    const totalBases = reads * readLength;
    const depth = totalBases / genomeSize;
    const totalMb = totalBases / 1e6;
    ensureFinite(totalBases, depth, totalMb);
    return { depth, totalMb };
  },
};

export const NUCLEOTIDE_COUNT_SPEC: FormulaSpec = {
  id: "nucleotide-count",
  fields: [{ key: "sequence", defaultValue: "ATGCGTACGT", kind: "text" }],
  outputs: [
    { key: "aPercent", unit: "%" },
    { key: "tPercent", unit: "%" },
    { key: "gPercent", unit: "%" },
    { key: "cPercent", unit: "%" },
    { key: "gcPercent", unit: "%" },
  ],
  compute: (raw) => {
    const sequence = inputText(raw, "sequence").replace(/[\s\d]/g, "").toUpperCase().replace(/U/g, "T");
    if (!sequence || !/^[ACGT]+$/.test(sequence)) throw new Error("input");
    let a = 0;
    let t = 0;
    let g = 0;
    let c = 0;
    for (const ch of sequence) {
      if (ch === "A") a += 1;
      else if (ch === "T") t += 1;
      else if (ch === "G") g += 1;
      else if (ch === "C") c += 1;
    }
    const total = sequence.length;
    return {
      aPercent: (a / total) * 100,
      tPercent: (t / total) * 100,
      gPercent: (g / total) * 100,
      cPercent: (c / total) * 100,
      gcPercent: ((g + c) / total) * 100,
    };
  },
};

/** 归一化 DNA 序列：去空白/数字、大写、U 按 T 处理；空或非法字符抛 "input"。 */
function dnaText(raw: Record<string, string>, key: string): string {
  const seq = inputText(raw, key).replace(/[\s\d]/g, "").toUpperCase().replace(/U/g, "T");
  if (!seq || !/^[ACGT]+$/.test(seq)) throw new Error("input");
  return seq;
}

export const KMER_COUNT_SPEC: FormulaSpec = {
  id: "kmer-count",
  fields: [
    { key: "sequence", defaultValue: "ATGCGATATGCG", kind: "text" },
    { key: "k", defaultValue: "3" },
  ],
  outputs: [
    { key: "totalKmers", format: "integer" },
    { key: "uniqueKmers", format: "integer" },
    { key: "topKmer" },
    { key: "topCount", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    const k = inputNumber(raw, "k");
    if (!Number.isInteger(k) || k < 1 || k > seq.length) throw new Error("input");
    const counts = new Map<string, number>();
    for (let i = 0; i + k <= seq.length; i += 1) {
      const kmer = seq.slice(i, i + k);
      counts.set(kmer, (counts.get(kmer) ?? 0) + 1);
    }
    let topKmer = "";
    let topCount = -1;
    for (const [kmer, count] of counts) {
      if (count > topCount) {
        topKmer = kmer;
        topCount = count;
      }
    }
    return { totalKmers: seq.length - k + 1, uniqueKmers: counts.size, topKmer, topCount };
  },
};

export const HOMOPOLYMER_RUNS_SPEC: FormulaSpec = {
  id: "homopolymer-runs",
  fields: [{ key: "sequence", defaultValue: "AAATTTGCAAAAT", kind: "text" }],
  outputs: [
    { key: "maxRun", format: "integer" },
    { key: "longestBase" },
    { key: "runCount", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    let runCount = 1;
    let currentBase = seq[0]!;
    let currentLen = 1;
    let maxRun = 1;
    let longestBase = currentBase;
    for (let i = 1; i < seq.length; i += 1) {
      const ch = seq[i]!;
      if (ch === currentBase) {
        currentLen += 1;
      } else {
        runCount += 1;
        currentBase = ch;
        currentLen = 1;
      }
      if (currentLen > maxRun) {
        maxRun = currentLen;
        longestBase = currentBase;
      }
    }
    return { maxRun, longestBase, runCount };
  },
};

export const CPG_RATIO_SPEC: FormulaSpec = {
  id: "cpg-ratio",
  fields: [{ key: "sequence", defaultValue: "ATGCGATCGATCG", kind: "text" }],
  outputs: [
    { key: "cpgCount", format: "integer" },
    { key: "expectedCount" },
    { key: "obsExpRatio" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    let c = 0;
    let g = 0;
    let cpg = 0;
    for (let i = 0; i < seq.length; i += 1) {
      const ch = seq[i]!;
      if (ch === "C") {
        c += 1;
        if (seq[i + 1] === "G") cpg += 1;
      } else if (ch === "G") {
        g += 1;
      }
    }
    const expectedCount = (c * g) / seq.length;
    if (expectedCount <= 0) throw new Error("input");
    const obsExpRatio = cpg / expectedCount;
    ensureFinite(expectedCount, obsExpRatio);
    return { cpgCount: cpg, expectedCount, obsExpRatio };
  },
};

const ORF_STOPS = new Set(["TAA", "TAG", "TGA"]);

export const ORF_SCAN_SPEC: FormulaSpec = {
  id: "orf-scan",
  fields: [{ key: "sequence", defaultValue: "ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG", kind: "text" }],
  outputs: [
    { key: "orfCount", format: "integer" },
    { key: "longestAa", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    let orfCount = 0;
    let longestAa = 0;
    for (let frame = 0; frame < 3; frame += 1) {
      let start: number | null = null;
      for (let i = frame; i + 3 <= seq.length; i += 3) {
        const codon = seq.slice(i, i + 3);
        if (start === null) {
          if (codon === "ATG") start = i;
        } else if (ORF_STOPS.has(codon)) {
          // 完整 ORF 不含终止密码子
          const aa = (i - start) / 3;
          if (aa > 0) {
            orfCount += 1;
            if (aa > longestAa) longestAa = aa;
          }
          start = null;
        }
      }
    }
    return { orfCount, longestAa };
  },
};

export const GC_SKEW_SPEC: FormulaSpec = {
  id: "gc-skew",
  fields: [{ key: "sequence", defaultValue: "ATGCGATCGATCG", kind: "text" }],
  outputs: [
    { key: "gcPercent", unit: "%" },
    { key: "gcSkewPercent", unit: "%" },
    { key: "length", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    let g = 0;
    let c = 0;
    for (const ch of seq) {
      if (ch === "G") g += 1;
      else if (ch === "C") c += 1;
    }
    if (g + c === 0) throw new Error("input");
    const gcPercent = ((g + c) / seq.length) * 100;
    // GC 偏斜 = (G − C)/(G + C)
    const gcSkewPercent = ((g - c) / (g + c)) * 100;
    ensureFinite(gcPercent, gcSkewPercent);
    return { gcPercent, gcSkewPercent, length: seq.length };
  },
};

export const MOTIF_SEARCH_SPEC: FormulaSpec = {
  id: "motif-search",
  fields: [
    { key: "sequence", defaultValue: "ATGGCCATGGCCATG", kind: "text" },
    { key: "motif", defaultValue: "ATG", kind: "text" },
  ],
  outputs: [
    { key: "count", format: "integer" },
    { key: "firstPosition", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    const motif = dnaText(raw, "motif");
    if (motif.length > seq.length) return { count: 0, firstPosition: 0 };
    // 允许重叠匹配，位置从 1 开始
    let count = 0;
    let firstPosition = 0;
    for (let pos = seq.indexOf(motif); pos >= 0; pos = seq.indexOf(motif, pos + 1)) {
      if (count === 0) firstPosition = pos + 1;
      count += 1;
    }
    return { count, firstPosition };
  },
};

export const PROTEIN_EXTINCTION_SPEC: FormulaSpec = {
  id: "protein-extinction",
  fields: [
    { key: "sequence", defaultValue: "WYCCLLAA", kind: "text" },
    { key: "a280", defaultValue: "0.5" },
  ],
  outputs: [
    { key: "extinctionCoeff", format: "integer", unit: "M⁻¹·cm⁻¹" },
    { key: "estMwDa", format: "integer", unit: "Da" },
    { key: "concentrationMgPerMl", unit: "mg/mL" },
  ],
  compute: (raw) => {
    const seq = inputText(raw, "sequence").replace(/\s+/g, "").toUpperCase();
    if (!seq || !/^[A-Z]+$/.test(seq)) throw new Error("input");
    const a280 = inputNumber(raw, "a280");
    requireNonNegative(a280);
    let w = 0;
    let y = 0;
    let cys = 0;
    for (const ch of seq) {
      if (ch === "W") w += 1;
      else if (ch === "Y") y += 1;
      else if (ch === "C") cys += 1;
    }
    // 消光系数（还原态、忽略胱氨酸）：ε₂₈₀ = 5500·nW + 1490·nY + 125·nC
    const extinctionCoeff = w * 5500 + y * 1490 + cys * 125;
    if (extinctionCoeff === 0) throw new Error("input");
    // 分子量按 110 Da/残基估算；c(mg/mL) = A₂₈₀·MW/ε
    const estMwDa = seq.length * 110;
    const concentrationMgPerMl = (a280 * estMwDa) / extinctionCoeff;
    ensureFinite(concentrationMgPerMl);
    return { extinctionCoeff, estMwDa, concentrationMgPerMl };
  },
};

export const CODON_USAGE_SPEC: FormulaSpec = {
  id: "codon-usage",
  fields: [{ key: "sequence", defaultValue: "ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG", kind: "text" }],
  outputs: [
    { key: "codonCount", format: "integer" },
    { key: "stopCodons", format: "integer" },
    { key: "gc3Percent", unit: "%" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    if (seq.length % 3 !== 0) throw new Error("input");
    const codons = seq.length / 3;
    let stopCodons = 0;
    let gc3 = 0;
    for (let i = 0; i + 3 <= seq.length; i += 3) {
      const codon = seq.slice(i, i + 3);
      if (codon === "TAA" || codon === "TAG" || codon === "TGA") stopCodons += 1;
      const third = codon[2]!;
      if (third === "G" || third === "C") gc3 += 1;
    }
    const gc3Percent = (gc3 / codons) * 100;
    ensureFinite(gc3Percent);
    return { codonCount: codons, stopCodons, gc3Percent };
  },
};
