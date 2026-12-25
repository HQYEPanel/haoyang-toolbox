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
