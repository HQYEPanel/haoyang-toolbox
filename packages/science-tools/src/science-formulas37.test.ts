import { describe, expect, it } from "vitest";
import { CODON_ORDER, countCodons, getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 37 oligo nearest-neighbor Tm", () => {
  it("computes SantaLucia 1998 Tm with salt and concentration terms", () => {
    const base = run("oligo-nearest-tm") as {
      tmC: number;
      deltaHKcal: number;
      deltaSCal: number;
      gcPercent: number;
      length: number;
    };
    expect(base.tmC).toBeCloseTo(61.87365762744804, 8);
    expect(base.deltaHKcal).toBeCloseTo(-222.9, 8);
    expect(base.deltaSCal).toBeCloseTo(-632.3655958700323, 8);
    expect(base.gcPercent).toBeCloseTo(50, 10);
    expect(base.length).toBe(28);

    const higherSalt = run("oligo-nearest-tm", { naConcentrationMm: "100" }) as { tmC: number; deltaSCal: number };
    expect(higherSalt.tmC).toBeCloseTo(65.37792267889995, 8);
    expect(higherSalt.deltaSCal).toBeCloseTo(-625.4784854839886, 8);
    const lowerStrand = run("oligo-nearest-tm", { strandConcentrationNm: "50" }) as { tmC: number };
    expect(lowerStrand.tmC).toBeCloseTo(60.27103783922331, 8);

    // 自互补序列：对称校正 −1.4 cal/(mol·K)，浓度项用 CT 而非 CT/4
    const selfComp = run("oligo-nearest-tm", { sequence: "ACGTACGT" }) as {
      tmC: number;
      deltaHKcal: number;
      deltaSCal: number;
      gcPercent: number;
      length: number;
    };
    expect(selfComp.tmC).toBeCloseTo(18.927782900655643, 8);
    expect(selfComp.deltaHKcal).toBeCloseTo(-57.4, 8);
    expect(selfComp.deltaSCal).toBeCloseTo(-166.31700633667504, 8);
    expect(selfComp.gcPercent).toBeCloseTo(50, 10);
    expect(selfComp.length).toBe(8);

    // RNA 的 U 按 T 处理、小写与空白归一化
    const rna = run("oligo-nearest-tm", { sequence: " cguuccaaagaugugggcaugagcuuac " }) as { tmC: number };
    expect(rna.tmC).toBeCloseTo(61.87365762744804, 8);
  });

  it("rejects out-of-range inputs", () => {
    expect(() => run("oligo-nearest-tm", { sequence: "ACGTACGT" })).not.toThrow();
    expect(() => run("oligo-nearest-tm", { sequence: "ACGTACG" })).toThrow("input");
    expect(() => run("oligo-nearest-tm", { sequence: "ACGTNNNN" })).toThrow("input");
    expect(() => run("oligo-nearest-tm", { sequence: "A".repeat(201) })).toThrow("input");
    expect(() => run("oligo-nearest-tm", { naConcentrationMm: "0" })).toThrow("input");
    expect(() => run("oligo-nearest-tm", { naConcentrationMm: "6000" })).toThrow("input");
    expect(() => run("oligo-nearest-tm", { strandConcentrationNm: "-1" })).toThrow("input");
    expect(() => run("oligo-nearest-tm", { strandConcentrationNm: "0" })).toThrow("input");
  });
});

describe("batch 37 assembly N50/L50 and N90/L90", () => {
  it("computes continuity metrics for contig length lists", () => {
    expect(run("assembly-n50")).toMatchObject({
      contigCount: 5,
      totalLength: 3200,
      largest: 1200,
      smallest: 200,
      n50: 900,
      l50: 2,
      n90: 300,
      l90: 4,
    });
    // 单条片段
    expect(run("assembly-n50", { lengths: "1500" })).toMatchObject({
      contigCount: 1,
      totalLength: 1500,
      largest: 1500,
      smallest: 1500,
      n50: 1500,
      l50: 1,
      n90: 1500,
      l90: 1,
    });
    // 90% 边界用整数比较：总长 30、90% = 27，累积 9+9+7=25 < 27，再加 5 得 30
    expect(run("assembly-n50", { lengths: "9, 9, 7, 5" })).toMatchObject({
      totalLength: 30,
      n50: 9,
      l50: 2,
      n90: 5,
      l90: 4,
    });
    // 总长 10、90% = 9：5+3=8 < 9，再加 2 正好 10
    expect(run("assembly-n50", { lengths: "2;3;5" })).toMatchObject({ n90: 2, l90: 3, n50: 5, l50: 1 });
  });

  it("rejects invalid length lists", () => {
    expect(() => run("assembly-n50", { lengths: "" })).toThrow("input");
    expect(() => run("assembly-n50", { lengths: "100, 0" })).toThrow("input");
    expect(() => run("assembly-n50", { lengths: "100, -5" })).toThrow("input");
    expect(() => run("assembly-n50", { lengths: "100, 2.5" })).toThrow("input");
    expect(() => run("assembly-n50", { lengths: "100, abc" })).toThrow("input");
  });
});

describe("batch 37 protein instability index", () => {
  it("sums Guruprasad dipeptide weights and classifies stability", () => {
    const unstable = run("protein-instability") as {
      instabilityIndex: number;
      length: number;
      dipeptideCount: number;
      isStable: number;
    };
    expect(unstable.instabilityIndex).toBeCloseTo(53.548484848, 8);
    expect(unstable.length).toBe(33);
    expect(unstable.dipeptideCount).toBe(32);
    expect(unstable.isStable).toBe(0);

    const stable = run("protein-instability", { sequence: "MKTIIALSYIFCLVFA" }) as {
      instabilityIndex: number;
      isStable: number;
      dipeptideCount: number;
    };
    expect(stable.instabilityIndex).toBeCloseTo(21.4125, 8);
    expect(stable.isStable).toBe(1);
    expect(stable.dipeptideCount).toBe(15);

    // 二肽权重按行优先：R 行 R 列为 58.28，两条残基的序列 II = 10 × 58.28 / 2 = 291.4
    const tiny = run("protein-instability", { sequence: "RR" }) as { instabilityIndex: number; isStable: number };
    expect(tiny.instabilityIndex).toBeCloseTo(291.4, 8);
    expect(tiny.isStable).toBe(0);
    // 小写与空白归一化后结果一致
    expect(run("protein-instability", { sequence: " mk tiiALS YIFCLVFA " })).toMatchObject({ isStable: 1 });
  });

  it("rejects invalid protein sequences", () => {
    expect(() => run("protein-instability", { sequence: "M" })).toThrow("input");
    expect(() => run("protein-instability", { sequence: "MKB" })).toThrow("input");
    expect(() => run("protein-instability", { sequence: "M K X" })).toThrow("input");
    expect(() => run("protein-instability", { sequence: "MK123" })).toThrow("input");
  });
});

describe("batch 37 codon frequency counter", () => {
  it("counts all 64 codons in the fixed +1 frame", () => {
    const result = countCodons("ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG");
    expect(result.entries).toHaveLength(64);
    expect(result.entries.map((entry) => entry.codon)).toEqual([...CODON_ORDER]);
    expect(result.totalCodons).toBe(13);
    expect(result.uniqueCodons).toBe(11);
    expect(result.stopCodons).toBe(2);
    expect(result.trailingBases).toBe(0);
    const byCodon = new Map(result.entries.map((entry) => [entry.codon, entry]));
    expect(byCodon.get("ATG")).toMatchObject({ count: 2, aminoAcid: "M" });
    expect(byCodon.get("GCC")).toMatchObject({ count: 2, aminoAcid: "A" });
    expect(byCodon.get("TGA")).toMatchObject({ count: 1, aminoAcid: "*" });
    expect(byCodon.get("TAG")).toMatchObject({ count: 1, aminoAcid: "*" });
    expect(byCodon.get("TTT")).toMatchObject({ count: 0, aminoAcid: "F", percent: 0 });
    expect(byCodon.get("ATG")?.percent).toBeCloseTo((2 / 13) * 100, 10);
    expect(result.top.map((entry) => entry.codon)).toEqual(["ATG", "GCC", "TAG"]);
  });

  it("normalizes input and reports trailing bases", () => {
    // 末尾 2 个碱基未成密码子；U 按 T 处理、小写与空白数字忽略
    const result = countCodons("  aug uuu uaa gg 12 ");
    expect(result.totalCodons).toBe(3);
    expect(result.trailingBases).toBe(2);
    expect(result.stopCodons).toBe(1);
    const byCodon = new Map(result.entries.map((entry) => [entry.codon, entry.count]));
    expect(byCodon.get("ATG")).toBe(1);
    expect(byCodon.get("TTT")).toBe(1);
    expect(byCodon.get("TAA")).toBe(1);
  });

  it("rejects empty, invalid and too-short sequences", () => {
    expect(() => countCodons("   ")).toThrow("empty");
    expect(() => countCodons("ATGN")).toThrow("invalid");
    expect(() => countCodons("AT")).toThrow("input");
  });
});
