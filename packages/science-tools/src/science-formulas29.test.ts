import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 29 aerospace formulas", () => {
  it("computes apsides, synodic period, Hill radius and plane-change delta-v", () => {
    const aps = run("periapsis-apoapsis") as { periapsis: number; apoapsis: number };
    expect(aps.periapsis).toBeCloseTo(6300, 6);
    expect(aps.apoapsis).toBeCloseTo(7700, 6);
    // 圆轨道 e=0 时近远拱点相等
    const circ = run("periapsis-apoapsis", { eccentricity: "0" }) as { periapsis: number; apoapsis: number };
    expect(circ.periapsis).toBeCloseTo(7000, 6);
    expect(circ.apoapsis).toBeCloseTo(7000, 6);
    expect(() => run("periapsis-apoapsis", { eccentricity: "1" })).toThrow("input");
    expect(() => run("periapsis-apoapsis", { eccentricity: "-0.1" })).toThrow("input");

    expect((run("synodic-period") as { synodicPeriod: number }).synodicPeriod).toBeCloseTo(779.9069, 2);
    expect(() => run("synodic-period", { period2: "365.25" })).toThrow("input");

    expect((run("hill-radius") as { hillRadius: number }).hillRadius).toBeCloseTo(1496417.7, 0);
    expect(() => run("hill-radius", { bodyMass: "0" })).toThrow("input");

    expect((run("plane-change") as { deltaV: number }).deltaV).toBeCloseTo(3.9858133, 6);
    expect((run("plane-change", { angleDeg: "180" }) as { deltaV: number }).deltaV).toBeCloseTo(15.4, 6);
    expect(() => run("plane-change", { angleDeg: "200" })).toThrow("input");
  });
});

describe("batch 29 biochemistry formulas", () => {
  it("computes binding free energy, weak acid ionization, buffer capacity and van't Hoff shift", () => {
    expect((run("binding-free-energy") as { deltaG: number }).deltaG).toBeCloseTo(-45.664076, 5);
    expect(() => run("binding-free-energy", { kdNm: "0" })).toThrow("input");

    const weak = run("weak-acid-ionization") as { alphaPercent: number; ph: number };
    expect(weak.alphaPercent).toBeCloseTo(1.332671, 5);
    expect(weak.ph).toBeCloseTo(2.875277, 5);
    expect(() => run("weak-acid-ionization", { concentration: "0" })).toThrow("input");

    const buf = run("buffer-capacity") as { beta: number };
    expect(buf.beta).toBeCloseTo(0.0575646, 6);
    // 远离 pKa 时缓冲容量趋近 0
    expect((run("buffer-capacity", { ph: "12" }) as { beta: number }).beta).toBeLessThan(1e-6);

    const vh = run("vanthoff-temperature") as { ratio: number; k2: number };
    expect(vh.ratio).toBeCloseTo(0.519679, 5);
    expect(vh.k2).toBeCloseTo(0.519679, 5);
    expect((run("vanthoff-temperature", { deltaH: "0" }) as { ratio: number }).ratio).toBeCloseTo(1, 12);
    expect(() => run("vanthoff-temperature", { deltaH: "1e6" })).toThrow("toolarge");
  });
});

describe("batch 29 biology formulas", () => {
  it("counts k-mers, homopolymer runs, CpG ratio and ORFs", () => {
    const kmer = run("kmer-count") as { totalKmers: number; uniqueKmers: number; topKmer: string; topCount: number };
    expect(kmer).toMatchObject({ totalKmers: 10, uniqueKmers: 7, topKmer: "ATG", topCount: 2 });
    expect(() => run("kmer-count", { k: "13" })).toThrow("input");
    expect(() => run("kmer-count", { sequence: "ATNX" })).toThrow("input");

    const runs = run("homopolymer-runs") as { maxRun: number; longestBase: string; runCount: number };
    expect(runs).toMatchObject({ maxRun: 4, longestBase: "A", runCount: 6 });
    expect(run("homopolymer-runs", { sequence: "acgu" })).toMatchObject({ maxRun: 1, runCount: 4 });

    const cpg = run("cpg-ratio") as { cpgCount: number; expectedCount: number; obsExpRatio: number };
    expect(cpg.cpgCount).toBe(3);
    expect(cpg.expectedCount).toBeCloseTo(0.9230769, 6);
    expect(cpg.obsExpRatio).toBeCloseTo(3.25, 6);
    expect(() => run("cpg-ratio", { sequence: "AAAA" })).toThrow("input");

    const orf = run("orf-scan") as { orfCount: number; longestAa: number };
    expect(orf).toMatchObject({ orfCount: 1, longestAa: 7 });
    // 没有终止密码子的 ORF 不计入“完整 ORF”
    expect(run("orf-scan", { sequence: "ATGAAACCCGGG" })).toMatchObject({ orfCount: 0, longestAa: 0 });
    expect(run("orf-scan", { sequence: "ATGTAAATGAAATAG" })).toMatchObject({ orfCount: 2, longestAa: 2 });
  });
});

describe("batch 29 chemical engineering formulas", () => {
  it("computes heat transfer area, Fenske stages, bubble pressure, residence time and Prandtl number", () => {
    expect((run("heat-transfer-area") as { area: number }).area).toBeCloseTo(5, 12);
    expect(() => run("heat-transfer-area", { uValue: "0" })).toThrow("input");

    expect((run("fenske-minimum-stages") as { minStages: number }).minStages).toBeCloseTo(6.426866, 5);
    expect(() => run("fenske-minimum-stages", { alphaAvg: "1" })).toThrow("input");

    const rb = run("raoult-bubble") as { bubblePressure: number; y1Percent: number };
    expect(rb.bubblePressure).toBeCloseTo(64, 12);
    expect(rb.y1Percent).toBeCloseTo(62.5, 12);
    expect(() => run("raoult-bubble", { x1: "1.2" })).toThrow("input");

    const rt = run("residence-time") as { tauMin: number; tauS: number };
    expect(rt).toMatchObject({ tauMin: 20, tauS: 1200 });
    expect(() => run("residence-time", { flow: "0" })).toThrow("input");

    expect((run("prandtl-number") as { prandtl: number }).prandtl).toBeCloseTo(6.9666667, 6);
    expect(() => run("prandtl-number", { conductivity: "0" })).toThrow("input");
  });
});

describe("batch 29 microbiology formulas", () => {
  it("computes chemostat dilution, Pirt maintenance, colony count and oxygen transfer", () => {
    const ch = run("chemostat-dilution") as { dilutionRate: number; doublingH: number };
    expect(ch.dilutionRate).toBeCloseTo(0.5, 12);
    expect(ch.doublingH).toBeCloseTo(1.3862944, 6);

    expect((run("pirt-maintenance") as { qs: number }).qs).toBeCloseTo(0.45, 12);
    expect(() => run("pirt-maintenance", { yxs: "0" })).toThrow("input");

    const col = run("colony-count") as { cfuPerMl: number; logCfu: number };
    expect(col.cfuPerMl).toBeCloseTo(1.5e9, 2);
    expect(col.logCfu).toBeCloseTo(9.176091, 5);
    expect(() => run("colony-count", { colonies: "0" })).toThrow("input");

    const ot = run("oxygen-transfer") as { otr: number; drivingForce: number };
    expect(ot.otr).toBeCloseTo(1200, 12);
    expect(ot.drivingForce).toBeCloseTo(6, 12);
    expect(() => run("oxygen-transfer", { cL: "9" })).toThrow("input");
  });
});

describe("batch 29 pharmacokinetics formulas", () => {
  it("computes dose AUC, time to target, constant infusion, extraction clearance, renal filtration and Tmax", () => {
    expect((run("pk-dose-auc") as { auc: number }).auc).toBeCloseTo(20, 12);
    expect(() => run("pk-dose-auc", { clearance: "0" })).toThrow("input");

    expect((run("pk-time-target") as { timeH: number }).timeH).toBeCloseTo(18.575425, 4);
    expect((run("pk-time-target", { cTarget: "10" }) as { timeH: number }).timeH).toBe(0);
    expect(() => run("pk-time-target", { cTarget: "20" })).toThrow("input");

    const ci = run("constant-infusion") as { css: number; concentration: number; percentSteady: number };
    expect(ci.css).toBeCloseTo(2, 12);
    expect(ci.concentration).toBeCloseTo(0.5857864, 6);
    expect(ci.percentSteady).toBeCloseTo(29.289322, 5);
    expect((run("constant-infusion", { time: "0" }) as { concentration: number }).concentration).toBe(0);

    const ec = run("extraction-clearance") as { extractionPercent: number; organClearance: number };
    expect(ec.extractionPercent).toBeCloseTo(60, 12);
    expect(ec.organClearance).toBeCloseTo(54, 12);
    expect(() => run("extraction-clearance", { venousConc: "12" })).toThrow("input");

    const rf = run("pk-renal-filtration") as { clearanceMlMin: number; clearanceLh: number };
    expect(rf.clearanceMlMin).toBeCloseTo(72, 12);
    expect(rf.clearanceLh).toBeCloseTo(4.32, 12);
    expect(() => run("pk-renal-filtration", { fu: "1.2" })).toThrow("input");

    expect((run("oral-tmax") as { tmaxH: number }).tmaxH).toBeCloseTo(1.5499254, 6);
    // ka = ke 时取极限 1/ke
    expect((run("oral-tmax", { ka: "0.2", ke: "0.2" }) as { tmaxH: number }).tmaxH).toBe(5);
  });
});

describe("batch 29 mechanics formulas", () => {
  it("computes axial stress/extension, Mohr circle, bearing life, vessel stress, vibration and centrifugal force", () => {
    expect((run("axial-stress") as { stress: number }).stress).toBeCloseTo(50, 12);
    // 压力（负力）得到负应力
    expect((run("axial-stress", { force: "-10000" }) as { stress: number }).stress).toBeCloseTo(-50, 12);
    expect(() => run("axial-stress", { area: "0" })).toThrow("input");

    const ax = run("axial-extension") as { extensionMm: number; strainPercent: number };
    expect(ax.extensionMm).toBeCloseTo(0.23809524, 8);
    expect(ax.strainPercent).toBeCloseTo(0.023809524, 8);
    expect(() => run("axial-extension", { modulusGpa: "0" })).toThrow("input");

    const mohr = run("mohr-circle") as { sigma1: number; sigma2: number; tauMax: number; thetaP: number };
    expect(mohr.sigma1).toBeCloseTo(92.426407, 5);
    expect(mohr.sigma2).toBeCloseTo(7.573593, 5);
    expect(mohr.tauMax).toBeCloseTo(42.426407, 5);
    expect(mohr.thetaP).toBeCloseTo(22.5, 10);

    const br = run("bearing-life") as { l10Mrev: number; l10H: number };
    expect(br.l10Mrev).toBeCloseTo(125, 12);
    expect(br.l10H).toBeCloseTo(1388.8889, 4);
    expect((run("bearing-life", { exponentP: "3.3333333" }) as { l10Mrev: number }).l10Mrev).toBeCloseTo(213.7, 0);

    const hoop = run("pressure-vessel-hoop") as { hoopStress: number; axialStress: number };
    expect(hoop.hoopStress).toBeCloseTo(100, 12);
    expect(hoop.axialStress).toBeCloseTo(50, 12);
    expect(() => run("pressure-vessel-hoop", { thicknessMm: "0" })).toThrow("input");

    const vib = run("vibration-damping") as { naturalHz: number; dampedHz: number; criticalDamping: number };
    expect(vib.naturalHz).toBeCloseTo(1.5915494, 6);
    expect(vib.dampedHz).toBeCloseTo(1.5895587, 6);
    expect(vib.criticalDamping).toBeCloseTo(200, 12);
    // 过阻尼时阻尼固有频率显示 0
    expect((run("vibration-damping", { dampingRatio: "1.5" }) as { dampedHz: number }).dampedHz).toBe(0);

    const cf = run("centrifugal-force") as { forceN: number; omegaRadS: number };
    expect(cf.omegaRadS).toBeCloseTo(314.159265, 6);
    expect(cf.forceN).toBeCloseTo(493480.22, 2);
    expect((run("centrifugal-force", { rpm: "0" }) as { forceN: number }).forceN).toBe(0);
  });
});

describe("batch 29 materials formulas", () => {
  it("computes thermal expansion, crystal density, mixture bounds and cubic plane spacing", () => {
    const te = run("thermal-expansion") as { expansionMm: number; microstrain: number };
    expect(te.expansionMm).toBeCloseTo(1.2, 12);
    expect(te.microstrain).toBeCloseTo(1200, 9);
    expect(() => run("thermal-expansion", { lengthMm: "0" })).toThrow("input");

    expect((run("crystal-density") as { densityGcm3: number }).densityGcm3).toBeCloseTo(2.163625, 5);
    expect(() => run("crystal-density", { latticeA: "0" })).toThrow("input");

    const rm = run("rule-mixtures") as { upperGpa: number; lowerGpa: number };
    expect(rm.upperGpa).toBeCloseTo(121.2, 10);
    expect(rm.lowerGpa).toBeCloseTo(7.334963, 5);
    // 两端体积分数极端时上界与下界分别退化到对应组分的模量
    expect(run("rule-mixtures", { f1: "0" })).toMatchObject({ upperGpa: 3, lowerGpa: 3 });
    expect(() => run("rule-mixtures", { f1: "1.5" })).toThrow("input");

    const cs = run("cubic-spacing") as { spacingA: number; spacingNm: number };
    expect(cs.spacingA).toBeCloseTo(3.2562555, 6);
    expect(cs.spacingNm).toBeCloseTo(0.32562555, 7);
    expect(() => run("cubic-spacing", { h: "0", k: "0", l: "0" })).toThrow("input");
    expect(() => run("cubic-spacing", { h: "1.5" })).toThrow("input");
  });
});

describe("batch 29 quantum formulas", () => {
  it("computes uncertainty lower bound, Bohr radius, Compton shift and photoelectric energy", () => {
    expect((run("uncertainty-momentum") as { minDeltaP: number }).minDeltaP / 5.272859088230783e-25).toBeCloseTo(1, 12);
    expect(() => run("uncertainty-momentum", { deltaX: "0" })).toThrow("input");

    const bohr = run("bohr-radius-state") as { radiusNm: number; radiusPm: number };
    expect(bohr.radiusNm).toBeCloseTo(0.0529177211, 9);
    expect(bohr.radiusPm).toBeCloseTo(52.9177211, 6);
    // n=2、Z=2 时半径为 2²/2 = 2 倍玻尔半径
    expect((run("bohr-radius-state", { n: "2", z: "2" }) as { radiusNm: number }).radiusNm).toBeCloseTo(0.1058354422, 9);
    expect(() => run("bohr-radius-state", { n: "0" })).toThrow("input");

    const compton = run("compton-shift") as { shiftPm: number; newWavelengthPm: number };
    expect(compton.shiftPm).toBeCloseTo(2.4263102, 6);
    expect(compton.newWavelengthPm).toBeCloseTo(12.4263102, 6);
    // 前向散射（0°）无位移
    expect((run("compton-shift", { angleDeg: "0" }) as { shiftPm: number }).shiftPm).toBe(0);
    expect(() => run("compton-shift", { angleDeg: "190" })).toThrow("input");

    const pe = run("photoelectric-energy") as { photonEnergyEv: number; keMaxEv: number };
    expect(pe.photonEnergyEv).toBeCloseTo(6.1992099, 5);
    expect(pe.keMaxEv).toBeCloseTo(1.4992099, 5);
    // 光子能量低于逸出功时不应发射电子
    expect(() => run("photoelectric-energy", { wavelengthNm: "400", workFunctionEv: "4.7" })).toThrow("input");
  });
});
