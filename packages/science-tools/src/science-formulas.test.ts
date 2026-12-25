import { describe, expect, it } from "vitest";
import { FORMULA_SPECS, getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("formula registry", () => {
  it("registers 30 unique specs with defaults for every field", () => {
    expect(FORMULA_SPECS).toHaveLength(112);
    const ids = FORMULA_SPECS.map((spec) => spec.id);
    expect(new Set(ids).size).toBe(112);
    for (const spec of FORMULA_SPECS) {
      expect(spec.fields.length).toBeGreaterThan(0);
      expect(spec.outputs.length).toBeGreaterThan(0);
      const out = run(spec.id);
      for (const item of spec.outputs) expect(out[item.key]).toBeDefined();
    }
  });
});

describe("aerospace formulas", () => {
  it("computes circular/escape speed, period, rocket delta-v and vis-viva speed", () => {
    const esc = run("escape-speed") as { vCirc: number; vEsc: number };
    expect(esc.vCirc).toBeCloseTo(7.67259865, 6);
    expect(esc.vEsc).toBeCloseTo(10.8506931, 6);
    expect(esc.vEsc / esc.vCirc).toBeCloseTo(Math.SQRT2, 12);

    const period = run("orbital-period") as { periodH: number; revPerDay: number };
    expect(period.periodH).toBeCloseTo(23.934325, 5);
    expect(period.revPerDay).toBeCloseTo(1.002744, 5);

    const rocket = run("rocket-delta-v") as { exhaustVelocity: number; massRatio: number; deltaVKmS: number };
    expect(rocket.exhaustVelocity).toBeCloseTo(2941.995, 3);
    expect(rocket.massRatio).toBeCloseTo(10, 12);
    expect(rocket.deltaVKmS).toBeCloseTo(6.7741938, 5);
    // 质量比 1 时速度增量为 0
    expect((run("rocket-delta-v", { m0: "100", mf: "100" }) as { deltaVKmS: number }).deltaVKmS).toBe(0);
    expect(() => run("rocket-delta-v", { m0: "100", mf: "200" })).toThrow("input");

    const vis = run("vis-viva") as { speedKmS: number; specificEnergy: number };
    expect(vis.speedKmS).toBeCloseTo(8.6038245, 5);
    expect(vis.specificEnergy).toBeCloseTo(-19.930022, 5);
    expect(() => run("vis-viva", { radius: "30000" })).toThrow("input");
    expect(() => run("escape-speed", { mu: "0" })).toThrow("input");
  });
});

describe("biochemistry formulas", () => {
  it("computes Gibbs equilibrium constant, Hill binding and osmotic pressure", () => {
    const gibbs = run("gibbs-equilibrium") as { k: number };
    expect(gibbs.k).toBeCloseTo(10, 3);
    expect((run("gibbs-equilibrium", { deltaG: "0" }) as { k: number }).k).toBeCloseTo(1, 12);
    expect(() => run("gibbs-equilibrium", { deltaG: "-1e6" })).toThrow("toolarge");
    expect(() => run("gibbs-equilibrium", { tempK: "0" })).toThrow("input");

    const hill = run("hill-binding") as { bound: number; occupancyPercent: number };
    expect(hill.bound).toBeCloseTo(80, 10);
    expect(hill.occupancyPercent).toBeCloseTo(80, 10);
    // 配体浓度为 0 时占有率为 0，不应除零
    expect((run("hill-binding", { ligand: "0" }) as { bound: number }).bound).toBe(0);

    const osm = run("osmotic-pressure") as { kpa: number; atm: number };
    expect(osm.kpa).toBeCloseTo(247.8957, 4);
    expect(osm.atm).toBeCloseTo(2.44654, 5);
    expect(() => run("osmotic-pressure", { molarity: "0" })).toThrow("input");
  });
});

describe("biology formulas", () => {
  it("computes Phred error, Hamming distance, sequencing depth and nucleotide composition", () => {
    const phred = run("phred-error") as { errorProb: number; accuracyPercent: number };
    expect(phred.errorProb).toBeCloseTo(0.001, 12);
    expect(phred.accuracyPercent).toBeCloseTo(99.9, 10);
    expect(() => run("phred-error", { q: "-1" })).toThrow("input");
    expect(() => run("phred-error", { q: "500" })).toThrow("input");

    const ham = run("hamming-distance") as { distance: number; identityPercent: number };
    expect(ham.distance).toBe(1);
    expect(ham.identityPercent).toBeCloseTo(87.5, 10);
    expect(() => run("hamming-distance", { a: "ACGT", b: "ACG" })).toThrow("input");
    expect((run("hamming-distance", { a: "acgt", b: "acgt" }) as { distance: number }).distance).toBe(0);

    const cov = run("sequencing-coverage") as { depth: number; totalMb: number };
    expect(cov.depth).toBeCloseTo(32.6087, 4);
    expect(cov.totalMb).toBeCloseTo(150, 10);
    expect(() => run("sequencing-coverage", { genomeSize: "0" })).toThrow("input");

    const nuc = run("nucleotide-count") as { aPercent: number; tPercent: number; gPercent: number; cPercent: number; gcPercent: number };
    expect(nuc.aPercent).toBeCloseTo(20, 10);
    expect(nuc.tPercent).toBeCloseTo(30, 10);
    expect(nuc.gPercent).toBeCloseTo(30, 10);
    expect(nuc.cPercent).toBeCloseTo(20, 10);
    expect(nuc.gcPercent).toBeCloseTo(50, 10);
    // U 按 T 处理、忽略空白与数字
    expect((run("nucleotide-count", { sequence: "augc 12" }) as { tPercent: number }).tPercent).toBeCloseTo(25, 10);
    expect(() => run("nucleotide-count", { sequence: "ATGX" })).toThrow("input");
  });
});

describe("chemical engineering formulas", () => {
  it("computes LMTD, ideal gas moles, pump power and reactor conversion", () => {
    const lmtd = run("lmtd") as { lmtd: number };
    expect(lmtd.lmtd).toBeCloseTo(34.760595, 5);
    // 两端温差相等时退化为该温差（避免 0/0）
    expect((run("lmtd", { hotIn: "80", hotOut: "60", coldIn: "20", coldOut: "40" }) as { lmtd: number }).lmtd).toBeCloseTo(40, 12);
    expect(() => run("lmtd", { coldOut: "95" })).toThrow("input");
    // 两端温差量级悬殊时 dt1/dt2 会溢出，仍应得到有限的大数值而非 0
    const extreme = run("lmtd", { hotIn: "1e308", hotOut: "1e-308", coldIn: "0", coldOut: "0" }) as { lmtd: number };
    expect(extreme.lmtd).toBeGreaterThan(1e300);

    const gas = run("ideal-gas-state") as { moles: number };
    expect(gas.moles).toBeCloseTo(1, 4);
    expect(() => run("ideal-gas-state", { tempK: "-5" })).toThrow("input");

    const pump = run("pump-power") as { hydraulicKw: number; shaftKw: number };
    expect(pump.hydraulicKw).toBeCloseTo(2.7240694, 5);
    expect(pump.shaftKw).toBeCloseTo(3.6320926, 5);
    expect(() => run("pump-power", { efficiency: "1.2" })).toThrow("input");
    expect(() => run("pump-power", { efficiency: "0" })).toThrow("input");

    const conv = run("cstr-pfr-conversion") as { cstrPercent: number; pfrPercent: number };
    expect(conv.cstrPercent).toBeCloseTo(50, 10);
    expect(conv.pfrPercent).toBeCloseTo(63.21206, 4);
    expect(run("cstr-pfr-conversion", { k: "0", tau: "0" })).toMatchObject({ cstrPercent: 0, pfrPercent: 0 });
  });
});

describe("microbiology formulas", () => {
  it("computes D/z thermal inactivation, log reduction and Monod growth", () => {
    const th = run("thermal-inactivation") as { dValue: number; logReduction: number; survivalPercent: number };
    expect(th.dValue).toBeCloseTo(19.90536, 4);
    expect(th.logReduction).toBeCloseTo(0.502377, 6);
    expect(th.survivalPercent).toBeCloseTo(31.45015, 4);
    expect((run("thermal-inactivation", { temp: "121" }) as { dValue: number }).dValue).toBe(5);

    const lr = run("log-reduction") as { logReduction: number; reductionPercent: number };
    expect(lr.logReduction).toBeCloseTo(4, 12);
    expect(lr.reductionPercent).toBeCloseTo(99.99, 10);
    expect(() => run("log-reduction", { n0: "10", n: "20" })).toThrow("input");

    const mono = run("monod-growth") as { mu: number; doublingH: number };
    expect(mono.mu).toBeCloseTo(1 / 3, 12);
    expect(mono.doublingH).toBeCloseTo(2.0794415, 6);
    expect(() => run("monod-growth", { substrate: "0" })).toThrow("input");
  });
});

describe("pharmacokinetics formulas", () => {
  it("computes bolus decay, loading/maintenance dose, accumulation and occupancy", () => {
    const bolus = run("pk-bolus-decay") as { c0: number; concentration: number };
    expect(bolus.c0).toBeCloseTo(2, 12);
    expect(bolus.concentration).toBeCloseTo(1.41421356, 6);
    expect((run("pk-bolus-decay", { time: "0" }) as { concentration: number }).concentration).toBeCloseTo(2, 12);

    const doses = run("pk-loading-maintenance") as { loadingDose: number; maintenanceDose: number };
    expect(doses.loadingDose).toBeCloseTo(100, 12);
    expect(doses.maintenanceDose).toBeCloseTo(120, 12);
    // 生物利用度 0.5 时剂量加倍
    expect((run("pk-loading-maintenance", { bioavailability: "0.5" }) as { loadingDose: number }).loadingDose).toBeCloseTo(200, 12);
    expect(() => run("pk-loading-maintenance", { bioavailability: "0" })).toThrow("input");

    const acc = run("pk-accumulation") as { accumulationRatio: number; troughPeakRatio: number; timeTo95: number };
    expect(acc.accumulationRatio).toBeCloseTo(1.546918, 6);
    expect(acc.troughPeakRatio).toBeCloseTo(0.3535534, 6);
    expect(acc.timeTo95).toBeCloseTo(34.5754, 4);
    // 给药间隔远大于半衰期时几乎不蓄积
    const rare = run("pk-accumulation", { tau: "1000" }) as { accumulationRatio: number; troughPeakRatio: number };
    expect(rare.accumulationRatio).toBeCloseTo(1, 10);
    expect(rare.troughPeakRatio).toBeCloseTo(0, 12);

    const ro = run("pk-receptor-occupancy") as { occupancyPercent: number; effect: number };
    expect(ro.occupancyPercent).toBeCloseTo(50, 10);
    expect(ro.effect).toBeCloseTo(50, 10);
    expect((run("pk-receptor-occupancy", { concentration: "0" }) as { occupancyPercent: number }).occupancyPercent).toBe(0);
    expect(() => run("pk-receptor-occupancy", { kd: "0" })).toThrow("input");
  });
});

describe("mechanics formulas", () => {
  it("computes circular section torsion, spring combination, belt ratio and flywheel energy", () => {
    const sec = run("circular-section") as { inertiaMm4: number; polarMm4: number; torsionStressMpa: number };
    expect(sec.inertiaMm4).toBeCloseTo(125663.706, 3);
    expect(sec.polarMm4).toBeCloseTo(251327.412, 3);
    expect(sec.torsionStressMpa).toBeCloseTo(39.7887358, 4);
    expect((run("circular-section", { torque: "0" }) as { torsionStressMpa: number }).torsionStressMpa).toBe(0);

    const spring = run("spring-combination") as { kSeries: number; kParallel: number; forceParallel: number };
    expect(spring.kSeries).toBeCloseTo(20 / 3, 12);
    expect(spring.kParallel).toBeCloseTo(30, 12);
    expect(spring.forceParallel).toBeCloseTo(150, 12);
    expect(() => run("spring-combination", { k1: "0" })).toThrow("input");

    const belt = run("belt-capstan") as { t2: number; ratio: number };
    expect(belt.ratio).toBeCloseTo(Math.exp(0.3 * Math.PI), 10);
    expect(belt.t2).toBeCloseTo(256.63324, 5);
    expect(() => run("belt-capstan", { mu: "-0.1" })).toThrow("input");

    const fly = run("flywheel-energy") as { inertia: number; energyJ: number; energyWh: number };
    expect(fly.inertia).toBeCloseTo(1.25, 12);
    expect(fly.energyJ).toBeCloseTo(61685.0275, 2);
    expect(fly.energyWh).toBeCloseTo(17.13473, 4);
    expect((run("flywheel-energy", { rpm: "0" }) as { energyJ: number }).energyJ).toBe(0);
  });
});

describe("quantum and atomic formulas", () => {
  it("computes photon energy, de Broglie wavelength, hydrogen-like levels and particle-in-box energy", () => {
    const photon = run("photon-energy") as { energyEv: number; frequencyThz: number };
    expect(photon.energyEv).toBeCloseTo(2.33053, 5);
    expect(photon.frequencyThz).toBeCloseTo(563.51966, 3);
    expect(() => run("photon-energy", { wavelength: "0" })).toThrow("input");

    const db = run("debroglie-wavelength") as { wavelengthNm: number; wavelengthA: number };
    expect(db.wavelengthNm).toBeCloseTo(0.7273895, 6);
    expect(db.wavelengthA).toBeCloseTo(7.273895, 5);
    expect(() => run("debroglie-wavelength", { mass: "0" })).toThrow("input");
    expect(() => run("debroglie-wavelength", { velocity: "1e-300" })).toThrow("toolarge");

    const hyd = run("hydrogen-energy") as { energyEv: number; wavelengthNm: number };
    expect(hyd.energyEv).toBeCloseTo(-3.4014233, 6);
    expect(hyd.wavelengthNm).toBeCloseTo(656.46961, 3);
    // 氢样离子 Z=2、n=2→3 波长缩为 1/4（He+ 近似）
    expect((run("hydrogen-energy", { z: "2" }) as { wavelengthNm: number }).wavelengthNm).toBeCloseTo(656.46961 / 4, 2);
    expect(() => run("hydrogen-energy", { n1: "3", n2: "2" })).toThrow("input");
    expect(() => run("hydrogen-energy", { n1: "1.5" })).toThrow("input");

    const box = run("particle-box-energy") as { energyEv: number; energyJ: number };
    expect(box.energyEv).toBeCloseTo(0.3760302, 6);
    expect(box.energyJ / 6.024667403229624e-20).toBeCloseTo(1, 12);
    // n=2 能量为 4 倍
    expect((run("particle-box-energy", { n: "2" }) as { energyEv: number }).energyEv).toBeCloseTo(0.3760302 * 4, 5);
    expect(() => run("particle-box-energy", { n: "0" })).toThrow("input");
  });
});
