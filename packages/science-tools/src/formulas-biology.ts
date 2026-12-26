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

export const N50_CONTIG_SPEC: FormulaSpec = {
  id: "n50-contig",
  fields: [{ key: "lengths", defaultValue: "1200,900,600,300,200", kind: "text" }],
  outputs: [
    { key: "contigCount", format: "integer" },
    { key: "totalLength", format: "integer" },
    { key: "n50", format: "integer" },
    { key: "largest", format: "integer" },
  ],
  compute: (raw) => {
    const tokens = inputText(raw, "lengths").split(/[,，;；\s]+/).filter(Boolean);
    if (tokens.length === 0) throw new Error("input");
    const lengths: number[] = [];
    for (const token of tokens) {
      const value = Number(token);
      if (!Number.isSafeInteger(value) || value <= 0) throw new Error("input");
      lengths.push(value);
    }
    lengths.sort((a, b) => b - a);
    let totalLength = 0;
    for (const value of lengths) totalLength += value;
    if (!Number.isSafeInteger(totalLength)) throw new Error("toolarge");
    const half = totalLength / 2;
    let cumulative = 0;
    let n50 = 0;
    for (const value of lengths) {
      cumulative += value;
      if (cumulative >= half) {
        n50 = value;
        break;
      }
    }
    return { contigCount: lengths.length, totalLength, n50, largest: lengths[0]! };
  },
};

const RESTRICTION_ENZYMES: ReadonlyArray<{ name: string; site: string }> = [
  { name: "EcoRI", site: "GAATTC" },
  { name: "BamHI", site: "GGATCC" },
  { name: "HindIII", site: "AAGCTT" },
  { name: "NotI", site: "GCGGCCGC" },
  { name: "XhoI", site: "CTCGAG" },
  { name: "PstI", site: "CTGCAG" },
  { name: "SalI", site: "GTCGAC" },
  { name: "KpnI", site: "GGTACC" },
  { name: "SacI", site: "GAGCTC" },
  { name: "SmaI", site: "CCCGGG" },
];

export const RESTRICTION_SITE_SPEC: FormulaSpec = {
  id: "restriction-site",
  fields: [{ key: "sequence", defaultValue: "GAATTCGGATCCGAATTC", kind: "text" }],
  outputs: [
    { key: "siteCount", format: "integer" },
    { key: "enzymesFound" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    let siteCount = 0;
    const found: string[] = [];
    for (const enzyme of RESTRICTION_ENZYMES) {
      let count = 0;
      for (let pos = seq.indexOf(enzyme.site); pos >= 0; pos = seq.indexOf(enzyme.site, pos + 1)) {
        count += 1;
      }
      if (count > 0) {
        siteCount += count;
        found.push(`${enzyme.name}×${count}`);
      }
    }
    return { siteCount, enzymesFound: found.join(", ") };
  },
};

export const SEQUENCE_ENTROPY_SPEC: FormulaSpec = {
  id: "sequence-entropy",
  fields: [{ key: "sequence", defaultValue: "ATGCGATCGATCG", kind: "text" }],
  outputs: [
    { key: "entropyBits", unit: "bit" },
    { key: "totalBases", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    const counts = new Map<string, number>();
    for (const ch of seq) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    let entropyBits = 0;
    for (const count of counts.values()) {
      const p = count / seq.length;
      entropyBits -= p * Math.log2(p);
    }
    ensureFinite(entropyBits);
    return { entropyBits, totalBases: seq.length };
  },
};

export const HARDY_WEINBERG_SPEC: FormulaSpec = {
  id: "hardy-weinberg",
  fields: [
    { key: "countAA", defaultValue: "40" },
    { key: "countAa", defaultValue: "40" },
    { key: "countaa", defaultValue: "20" },
  ],
  outputs: [
    { key: "pFrequency" },
    { key: "qFrequency" },
    { key: "expectedAA" },
    { key: "expectedAa" },
    { key: "expectedaa" },
  ],
  compute: (raw) => {
    const countAA = inputNumber(raw, "countAA");
    const countAa = inputNumber(raw, "countAa");
    const countaa = inputNumber(raw, "countaa");
    for (const value of [countAA, countAa, countaa]) {
      if (!Number.isInteger(value) || value < 0) throw new Error("input");
    }
    const total = countAA + countAa + countaa;
    if (total <= 0) throw new Error("input");
    // 等位基因频率：p = (2·AA + Aa)/(2N)，q = 1 − p；平衡预期 AA = Np²，Aa = 2Npq，aa = Nq²
    const pFrequency = (2 * countAA + countAa) / (2 * total);
    const qFrequency = 1 - pFrequency;
    const expectedAA = total * pFrequency * pFrequency;
    const expectedAa = total * 2 * pFrequency * qFrequency;
    const expectedaa = total * qFrequency * qFrequency;
    ensureFinite(pFrequency, qFrequency, expectedAA, expectedAa, expectedaa);
    return { pFrequency, qFrequency, expectedAA, expectedAa, expectedaa };
  },
};

const PROTEIN_PKA_ACID: Record<string, number> = { D: 4.05, E: 4.45, C: 9.0, Y: 10.0 };
// 组氨酸侧链为碱性（质子化带正电、去质子化中性），不进入酸侧电荷列表
const PROTEIN_PKA_BASE: Record<string, number> = { K: 10.0, R: 12.0, H: 5.98 };
const PROTEIN_PKA_N_TERM = 7.5;
const PROTEIN_PKA_C_TERM = 3.55;
const STANDARD_AA_RE = /^[ACDEFGHIKLMNPQRSTVWY]+$/;
const POSITIVE_AA = new Set(["K", "R", "H"]);
const NEGATIVE_AA = new Set(["D", "E"]);

/** 给定 pH 下的蛋白净电荷（N 端 7.5、C 端 3.55、侧链 pKa 采用常用近似值）。 */
function proteinNetCharge(seq: string, ph: number): number {
  let positive = 1 / (1 + Math.pow(10, ph - PROTEIN_PKA_N_TERM));
  let negative = 1 / (1 + Math.pow(10, PROTEIN_PKA_C_TERM - ph));
  for (const ch of seq) {
    const acid = PROTEIN_PKA_ACID[ch];
    const base = PROTEIN_PKA_BASE[ch];
    if (base !== undefined) positive += 1 / (1 + Math.pow(10, ph - base));
    else if (acid !== undefined) negative += 1 / (1 + Math.pow(10, acid - ph));
  }
  return positive - negative;
}

export const PROTEIN_CHARGE_SPEC: FormulaSpec = {
  id: "protein-charge",
  fields: [
    { key: "sequence", defaultValue: "AKDERH", kind: "text" },
    { key: "ph", defaultValue: "7" },
  ],
  outputs: [
    { key: "netCharge" },
    { key: "isoelectricPoint" },
    { key: "positiveResidues", format: "integer" },
    { key: "negativeResidues", format: "integer" },
  ],
  compute: (raw) => {
    const seq = inputText(raw, "sequence").replace(/\s+/g, "").toUpperCase();
    if (!STANDARD_AA_RE.test(seq)) throw new Error("input");
    const ph = inputNumber(raw, "ph");
    if (ph < 0 || ph > 14) throw new Error("input");
    const netCharge = proteinNetCharge(seq, ph);
    // 等电点：净电荷为 0 的 pH，在 [0, 14] 上二分
    let low = 0;
    let high = 14;
    for (let i = 0; i < 60; i += 1) {
      const mid = (low + high) / 2;
      if (proteinNetCharge(seq, mid) > 0) low = mid;
      else high = mid;
    }
    const isoelectricPoint = (low + high) / 2;
    let positiveResidues = 0;
    let negativeResidues = 0;
    for (const ch of seq) {
      if (POSITIVE_AA.has(ch)) positiveResidues += 1;
      if (NEGATIVE_AA.has(ch)) negativeResidues += 1;
    }
    ensureFinite(netCharge, isoelectricPoint);
    return { netCharge, isoelectricPoint, positiveResidues, negativeResidues };
  },
};

export const CODON_FRAME_COUNT_SPEC: FormulaSpec = {
  id: "codon-frame-count",
  fields: [
    { key: "sequence", defaultValue: "ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG", kind: "text" },
    { key: "codon", defaultValue: "ATG", kind: "text" },
  ],
  outputs: [
    { key: "codonMatches", format: "integer" },
    { key: "totalCodons", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    const codon = dnaText(raw, "codon");
    if (codon.length !== 3) throw new Error("input");
    if (seq.length % 3 !== 0) throw new Error("input");
    let codonMatches = 0;
    let totalCodons = 0;
    for (let i = 0; i + 3 <= seq.length; i += 3) {
      totalCodons += 1;
      if (seq.slice(i, i + 3) === codon) codonMatches += 1;
    }
    return { codonMatches, totalCodons };
  },
};

export const OLIGO_WALLACE_TM_SPEC: FormulaSpec = {
  id: "oligo-wallace-tm",
  fields: [{ key: "sequence", defaultValue: "ATCGATCGATCG", kind: "text" }],
  outputs: [
    { key: "tmC", unit: "°C" },
    { key: "gcPercent", unit: "%" },
    { key: "length", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    if (seq.length > 200) throw new Error("input");
    let at = 0;
    let gc = 0;
    for (const ch of seq) {
      if (ch === "A" || ch === "T") at += 1;
      else gc += 1;
    }
    // Wallace 规则（适用于约 14 nt 以下的短引物）：T_m ≈ 2·(A+T) + 4·(G+C) °C
    const tmC = 2 * at + 4 * gc;
    const gcPercent = (gc / seq.length) * 100;
    ensureFinite(tmC, gcPercent);
    return { tmC, gcPercent, length: seq.length };
  },
};

export const PROTEIN_AROMATICITY_SPEC: FormulaSpec = {
  id: "protein-aromaticity",
  fields: [{ key: "sequence", defaultValue: "MKAWYFVLL", kind: "text" }],
  outputs: [
    { key: "aromaticPercent", unit: "%" },
    { key: "aromaticCount", format: "integer" },
    { key: "length", format: "integer" },
  ],
  compute: (raw) => {
    const seq = inputText(raw, "sequence").replace(/\s+/g, "").toUpperCase();
    if (!STANDARD_AA_RE.test(seq)) throw new Error("input");
    let aromaticCount = 0;
    for (const ch of seq) {
      // 芳香族残基：苯丙氨酸 F、色氨酸 W、酪氨酸 Y
      if (ch === "F" || ch === "W" || ch === "Y") aromaticCount += 1;
    }
    const aromaticPercent = (aromaticCount / seq.length) * 100;
    ensureFinite(aromaticPercent);
    return { aromaticPercent, aromaticCount, length: seq.length };
  },
};

export const AMINO_ACID_GROUPS_SPEC: FormulaSpec = {
  id: "amino-acid-groups",
  fields: [{ key: "sequence", defaultValue: "MKVLWADRH", kind: "text" }],
  outputs: [
    { key: "acidicCount", format: "integer" },
    { key: "basicCount", format: "integer" },
    { key: "aromaticCount", format: "integer" },
    { key: "hydrophobicCount", format: "integer" },
    { key: "length", format: "integer" },
    { key: "hydrophobicPercent", unit: "%" },
  ],
  compute: (raw) => {
    const seq = inputText(raw, "sequence").replace(/\s+/g, "").toUpperCase();
    if (!STANDARD_AA_RE.test(seq)) throw new Error("input");
    const ACIDIC = "DE";
    const BASIC = "KRH";
    const AROMATIC = "FWY";
    const HYDROPHOBIC = "AVILMFWP";
    let acidicCount = 0;
    let basicCount = 0;
    let aromaticCount = 0;
    let hydrophobicCount = 0;
    for (const ch of seq) {
      if (ACIDIC.includes(ch)) acidicCount += 1;
      if (BASIC.includes(ch)) basicCount += 1;
      if (AROMATIC.includes(ch)) aromaticCount += 1;
      if (HYDROPHOBIC.includes(ch)) hydrophobicCount += 1;
    }
    const hydrophobicPercent = (hydrophobicCount / seq.length) * 100;
    ensureFinite(hydrophobicPercent);
    return {
      acidicCount,
      basicCount,
      aromaticCount,
      hydrophobicCount,
      length: seq.length,
      hydrophobicPercent,
    };
  },
};

/** 双序列全局比对（Needleman–Wunsch，匹配 +1、错配 −1、空位 −1，批次 35）。 */
export const SEQUENCE_ALIGNMENT_SPEC: FormulaSpec = {
  id: "sequence-alignment",
  fields: [
    { key: "seqA", defaultValue: "GATTACA", kind: "text" },
    { key: "seqB", defaultValue: "GCATGCU", kind: "text" },
  ],
  outputs: [
    { key: "alignmentA" },
    { key: "alignmentB" },
    { key: "score", format: "integer" },
    { key: "identityPercent", unit: "%" },
  ],
  compute: (raw) => {
    const seqA = inputText(raw, "seqA").toUpperCase();
    const seqB = inputText(raw, "seqB").toUpperCase();
    if (!/^[A-Z]+$/.test(seqA) || !/^[A-Z]+$/.test(seqB)) throw new Error("input");
    if (seqA.length > 300 || seqB.length > 300) throw new Error("input");
    const m = seqA.length;
    const n = seqB.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
    for (let i = 1; i <= m; i += 1) dp[i]![0] = -i;
    for (let j = 1; j <= n; j += 1) dp[0]![j] = -j;
    for (let i = 1; i <= m; i += 1) {
      for (let j = 1; j <= n; j += 1) {
        const match = seqA[i - 1] === seqB[j - 1] ? 1 : -1;
        const diag = (dp[i - 1]?.[j - 1] ?? 0) + match;
        const up = (dp[i - 1]?.[j] ?? 0) - 1;
        const left = (dp[i]?.[j - 1] ?? 0) - 1;
        dp[i]![j] = Math.max(diag, up, left);
      }
    }
    let i = m;
    let j = n;
    let alignedA = "";
    let alignedB = "";
    let matches = 0;
    let columns = 0;
    while (i > 0 || j > 0) {
      const current = dp[i]?.[j] ?? 0;
      if (i > 0 && j > 0) {
        const match = seqA[i - 1] === seqB[j - 1] ? 1 : -1;
        if (current === (dp[i - 1]?.[j - 1] ?? 0) + match) {
          alignedA = (seqA[i - 1] ?? "") + alignedA;
          alignedB = (seqB[j - 1] ?? "") + alignedB;
          if (match === 1) matches += 1;
          columns += 1;
          i -= 1;
          j -= 1;
          continue;
        }
      }
      if (i > 0 && current === (dp[i - 1]?.[j] ?? 0) - 1) {
        alignedA = (seqA[i - 1] ?? "") + alignedA;
        alignedB = "-" + alignedB;
        columns += 1;
        i -= 1;
        continue;
      }
      alignedA = "-" + alignedA;
      alignedB = (seqB[j - 1] ?? "") + alignedB;
      columns += 1;
      j -= 1;
    }
    const score = dp[m]?.[n] ?? 0;
    const identityPercent = columns > 0 ? (matches / columns) * 100 : 0;
    ensureFinite(score, identityPercent);
    return { alignmentA: alignedA, alignmentB: alignedB, score, identityPercent };
  },
};

/** 最近邻法 DNA 双链 Tm 参数（SantaLucia 1998 统一参数；ΔH 单位 kcal/mol，ΔS 单位 cal/(mol·K)）。 */
const NN_DNA_PARAMS: Record<string, readonly [number, number]> = {
  AA: [-7.9, -22.2],
  TT: [-7.9, -22.2],
  AT: [-7.2, -20.4],
  TA: [-7.2, -21.3],
  CA: [-8.5, -22.7],
  TG: [-8.5, -22.7],
  GT: [-8.4, -22.4],
  AC: [-8.4, -22.4],
  CT: [-7.8, -21.0],
  AG: [-7.8, -21.0],
  GA: [-8.2, -22.2],
  TC: [-8.2, -22.2],
  CG: [-10.6, -27.2],
  GC: [-9.8, -24.4],
  GG: [-8.0, -19.9],
  CC: [-8.0, -19.9],
};

const DNA_COMPLEMENT: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };

/** 判断序列是否自互补（与自身反向互补相同），用于对称校正与浓度项。 */
function isSelfComplementary(seq: string): boolean {
  for (let i = 0; i < seq.length; i += 1) {
    if (seq[i] !== DNA_COMPLEMENT[seq[seq.length - 1 - i] ?? ""]) return false;
  }
  return true;
}

/** 最近邻法 Tm：SantaLucia 1998 统一参数 + 终端 AT 罚分 + 自互补对称校正 + 单价盐校正。 */
export const OLIGO_NEAREST_TM_SPEC: FormulaSpec = {
  id: "oligo-nearest-tm",
  fields: [
    { key: "sequence", defaultValue: "CGTTCCAAAGATGTGGGCATGAGCTTAC", kind: "text" },
    { key: "naConcentrationMm", defaultValue: "50" },
    { key: "strandConcentrationNm", defaultValue: "250" },
  ],
  outputs: [
    { key: "tmC", unit: "°C" },
    { key: "deltaHKcal", unit: "kcal/mol" },
    { key: "deltaSCal", unit: "cal/(mol·K)" },
    { key: "gcPercent", unit: "%" },
    { key: "length", format: "integer" },
  ],
  compute: (raw) => {
    const seq = dnaText(raw, "sequence");
    if (seq.length < 8 || seq.length > 200) throw new Error("input");
    const naMm = inputNumber(raw, "naConcentrationMm");
    const strandNm = inputNumber(raw, "strandConcentrationNm");
    if (!(naMm > 0 && naMm <= 5000) || !(strandNm > 0 && strandNm <= 1e7)) throw new Error("input");
    let deltaH = 0.2;
    let deltaS = -5.7;
    for (let i = 0; i + 1 < seq.length; i += 1) {
      const pair = NN_DNA_PARAMS[seq.slice(i, i + 2)];
      if (!pair) throw new Error("input");
      deltaH += pair[0];
      deltaS += pair[1];
    }
    // 末端为 A·T 碱基对时每个末端加 +2.2 kcal/mol 与 +6.9 cal/(mol·K)（SantaLucia 1998）
    for (const end of [seq[0], seq[seq.length - 1]]) {
      if (end === "A" || end === "T") {
        deltaH += 2.2;
        deltaS += 6.9;
      }
    }
    const selfComplementary = isSelfComplementary(seq);
    if (selfComplementary) deltaS -= 1.4;
    // 单价盐校正：ΔS_salt = ΔS + 0.368·(N−1)·ln[Na⁺]（[Na⁺] 单位 M）
    const deltaSSalt = deltaS + 0.368 * (seq.length - 1) * Math.log(naMm / 1000);
    const ct = strandNm * 1e-9;
    const k = selfComplementary ? ct : ct / 4;
    const denominator = deltaSSalt + 1.987 * Math.log(k);
    if (!(denominator < 0)) throw new Error("input");
    const tmC = (deltaH * 1000) / denominator - 273.15;
    let gc = 0;
    for (const ch of seq) if (ch === "G" || ch === "C") gc += 1;
    const gcPercent = (gc / seq.length) * 100;
    ensureFinite(tmC, deltaH, deltaSSalt, gcPercent);
    return { tmC, deltaHKcal: deltaH, deltaSCal: deltaSSalt, gcPercent, length: seq.length };
  },
};

/** 组装连续性指标：按片段长度降序累计，达到总长 50% / 90% 时的片段长度与片段数。 */
export const ASSEMBLY_N50_SPEC: FormulaSpec = {
  id: "assembly-n50",
  fields: [{ key: "lengths", defaultValue: "1200,900,600,300,200", kind: "text" }],
  outputs: [
    { key: "contigCount", format: "integer" },
    { key: "totalLength", format: "integer" },
    { key: "largest", format: "integer" },
    { key: "smallest", format: "integer" },
    { key: "n50", format: "integer" },
    { key: "l50", format: "integer" },
    { key: "n90", format: "integer" },
    { key: "l90", format: "integer" },
  ],
  compute: (raw) => {
    const tokens = inputText(raw, "lengths").split(/[,，;；\s]+/).filter(Boolean);
    if (tokens.length === 0 || tokens.length > 100000) throw new Error("input");
    const lengths: number[] = [];
    for (const token of tokens) {
      const value = Number(token);
      if (!Number.isSafeInteger(value) || value <= 0 || value > 1e12) throw new Error("input");
      lengths.push(value);
    }
    lengths.sort((a, b) => b - a);
    let totalLength = 0;
    for (const value of lengths) totalLength += value;
    if (!Number.isSafeInteger(totalLength) || totalLength > 1e13) throw new Error("toolarge");
    const threshold = (percent: number): { nx: number; lx: number } => {
      let cumulative = 0;
      for (let i = 0; i < lengths.length; i += 1) {
        cumulative += lengths[i]!;
        // 整数比较避免 0.9·total 的浮点误差
        if (cumulative * 100 >= totalLength * percent) return { nx: lengths[i]!, lx: i + 1 };
      }
      const last = lengths[lengths.length - 1]!;
      return { nx: last, lx: lengths.length };
    };
    const half = threshold(50);
    const ninety = threshold(90);
    return {
      contigCount: lengths.length,
      totalLength,
      largest: lengths[0]!,
      smallest: lengths[lengths.length - 1]!,
      n50: half.nx,
      l50: half.lx,
      n90: ninety.nx,
      l90: ninety.lx,
    };
  },
};

/**
 * 二肽不稳定权重表（Guruprasad, Reddy & Pandit, Protein Engineering 4:155–161, 1990）。
 * 行、列顺序与 PROTEIN_AA_ORDER 一致，共 20×20 个权重；每个行字符串按该顺序给出 20 个值。
 */
const PROTEIN_AA_ORDER = "ACDEFGHIKLMNPQRSTVWY";
const PROTEIN_DIWV_ROWS: readonly string[] = [
  "1, 44.94, -7.49, 1, 1, 1, -7.49, 1, 1, 1, 1, 1, 20.26, 1, 1, 1, 1, 1, 1, 1",
  "1, 1, 20.26, 1, 1, 1, 33.6, 1, 1, 20.26, 33.6, 1, 20.26, -6.54, 1, 1, 33.6, -6.54, 24.68, 1",
  "1, 1, 1, 1, -6.54, 1, 1, 1, -7.49, 1, 1, 1, 1, 1, -6.54, 20.26, -14.03, 1, 1, 1",
  "1, 44.94, 20.26, 33.6, 1, 1, -6.54, 20.26, 1, 1, 1, 1, 20.26, 20.26, 1, 20.26, 1, 1, -14.03, 1",
  "1, 1, 13.34, 1, 1, 1, 1, 1, -14.03, 1, 1, 1, 20.26, 1, 1, 1, 1, 1, 1, 33.601",
  "-7.49, 1, 1, -6.54, 1, 13.34, 1, -7.49, -7.49, 1, 1, -7.49, 1, 1, 1, 1, -7.49, 1, 13.34, -7.49",
  "1, 1, 1, 1, -9.37, -9.37, 1, 44.94, 24.68, 1, 1, 24.68, -1.88, 1, 1, 1, -6.54, 1, -1.88, 44.94",
  "1, 1, 1, 44.94, 1, 1, 13.34, 1, -7.49, 20.26, 1, 1, -1.88, 1, 1, 1, 1, -7.49, 1, 1",
  "1, 1, 1, 1, 1, -7.49, 1, -7.49, 1, -7.49, 33.6, 1, -6.54, 24.64, 33.6, 1, 1, -7.49, 1, 1",
  "1, 1, 1, 1, 1, 1, 1, 1, -7.49, 1, 1, 1, 20.26, 33.6, 20.26, 1, 1, 1, 24.68, 1",
  "13.34, 1, 1, 1, 1, 1, 58.28, 1, 1, 1, -1.88, 1, 44.94, -6.54, -6.54, 44.94, -1.88, 1, 1, 24.68",
  "1, -1.88, 1, 1, -14.03, -14.03, 1, 44.94, 24.68, 1, 1, 1, -1.88, -6.54, 1, 1, -7.49, 1, -9.37, 1",
  "20.26, -6.54, -6.54, 18.38, 20.26, 1, 1, 1, 1, 1, -6.54, 1, 20.26, 20.26, -6.54, 20.26, 1, 20.26, -1.88, 1",
  "1, -6.54, 20.26, 20.26, -6.54, 1, 1, 1, 1, 1, 1, 1, 20.26, 20.26, 1, 44.94, 1, -6.54, 1, -6.54",
  "1, 1, 1, 1, 1, -7.49, 20.26, 1, 1, 1, 1, 13.34, 20.26, 20.26, 58.28, 44.94, 1, 1, 58.28, -6.54",
  "1, 33.6, 1, 20.26, 1, 1, 1, 1, 1, 1, 1, 1, 44.94, 20.26, 20.26, 20.26, 1, 1, 1, 1",
  "1, 1, 1, 20.26, 13.34, -7.49, 1, 1, 1, 1, 1, -14.03, 1, -6.54, 1, 1, 1, 1, -14.03, 1",
  "1, 1, -14.03, 1, 1, -7.49, 1, 1, -1.88, 1, 1, 1, 20.26, 1, 1, 1, -7.49, 1, 1, -6.54",
  "-14.03, 1, 1, 1, 1, -9.37, 24.68, 1, 1, 13.34, 24.68, 13.34, 1, 1, 1, 1, -14.03, -7.49, 1, 1",
  "24.68, 1, 24.68, -6.54, 1, -7.49, 13.34, 1, 1, 1, 44.94, 1, 13.34, 1, -15.91, 1, -7.49, 1, -9.37, 13.34",
];
const PROTEIN_DIWV: readonly (readonly number[])[] = PROTEIN_DIWV_ROWS.map((row) => row.split(",").map(Number));
const PROTEIN_AA_INDEX: Record<string, number> = Object.fromEntries(
  [...PROTEIN_AA_ORDER].map((ch, index) => [ch, index])
);
// 校验表尺寸，避免维护时漏值
if (PROTEIN_DIWV.length !== 20 || PROTEIN_DIWV.some((row) => row.length !== 20)) {
  throw new Error("DIWV table must be 20×20");
}

export const PROTEIN_INSTABILITY_SPEC: FormulaSpec = {
  id: "protein-instability",
  fields: [{ key: "sequence", defaultValue: "MKTAYIAKQRQISFVKSHFSRQLEERLGLIEVQ", kind: "text" }],
  outputs: [
    { key: "instabilityIndex" },
    { key: "length", format: "integer" },
    { key: "dipeptideCount", format: "integer" },
    { key: "isStable", format: "integer" },
  ],
  compute: (raw) => {
    const seq = inputText(raw, "sequence").replace(/\s+/g, "").toUpperCase();
    if (!STANDARD_AA_RE.test(seq) || seq.length < 2) throw new Error("input");
    if (seq.length > 100000) throw new Error("toolarge");
    let sum = 0;
    for (let i = 0; i + 1 < seq.length; i += 1) {
      const row = PROTEIN_AA_INDEX[seq[i]!];
      const col = PROTEIN_AA_INDEX[seq[i + 1]!];
      if (row === undefined || col === undefined) throw new Error("input");
      sum += PROTEIN_DIWV[row]?.[col] ?? 0;
    }
    // 不稳定指数 II = 10 × Σ(二肽权重) / 残基数；II < 40 判为稳定
    const instabilityIndex = (sum / seq.length) * 10;
    ensureFinite(instabilityIndex);
    return {
      instabilityIndex,
      length: seq.length,
      dipeptideCount: seq.length - 1,
      isStable: instabilityIndex < 40 ? 1 : 0,
    };
  },
};
