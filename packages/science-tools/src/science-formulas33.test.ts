import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 33 quantum formulas", () => {
  it("computes Bloch radius, purity, entropy, thermal polarization and detuned Rabi probability", () => {
    const qp = run("qubit-purity-radius") as { blochRadius: number; purity: number };
    expect(qp.blochRadius).toBeCloseTo(0.8485281374, 9);
    expect(qp.purity).toBeCloseTo(0.86, 10);
    expect(run("qubit-purity-radius", { bx: "1", by: "0", bz: "0" })).toMatchObject({ blochRadius: 1, purity: 1 });
    expect(run("qubit-purity-radius", { bx: "0", by: "0", bz: "0" })).toMatchObject({ blochRadius: 0, purity: 0.5 });
    // 分量均为 1 时向量长度超过 1，不是物理量子态
    expect(() => run("qubit-purity-radius", { bx: "1", by: "1", bz: "0" })).toThrow("input");
    expect(() => run("qubit-purity-radius", { bx: "1.1" })).toThrow("input");

    const qe = run("qubit-entropy-radius") as { entropyBits: number; excitedPopulation: number; purity: number };
    expect(qe.entropyBits).toBeCloseTo(0.4689955936, 9);
    expect(qe.excitedPopulation).toBeCloseTo(0.9, 10);
    expect(qe.purity).toBeCloseTo(0.82, 10);
    // r = 0 为最大混合态：熵 1 bit、纯度 0.5
    const mixed = run("qubit-entropy-radius", { blochRadius: "0" }) as { entropyBits: number; excitedPopulation: number; purity: number };
    expect(mixed.entropyBits).toBeCloseTo(1, 10);
    expect(mixed.excitedPopulation).toBeCloseTo(0.5, 10);
    expect(mixed.purity).toBeCloseTo(0.5, 10);
    // r = 1 为纯态：熵 0 bit、纯度 1
    const pure = run("qubit-entropy-radius", { blochRadius: "1" }) as { entropyBits: number; excitedPopulation: number; purity: number };
    expect(pure.entropyBits).toBeCloseTo(0, 10);
    expect(pure.excitedPopulation).toBeCloseTo(1, 10);
    expect(pure.purity).toBeCloseTo(1, 10);
    expect(() => run("qubit-entropy-radius", { blochRadius: "1.1" })).toThrow("input");
    expect(() => run("qubit-entropy-radius", { blochRadius: "-0.1" })).toThrow("input");

    const sp = run("spin-thermal-polarization") as { polarization: number; populationRatio: number };
    expect(sp.polarization).toBeCloseTo(0.00193408394, 10);
    expect(sp.populationRatio).toBeCloseTo(0.9961392990, 10);
    expect(run("spin-thermal-polarization", { levelGapEv: "0" })).toMatchObject({ polarization: 0, populationRatio: 1 });
    expect(() => run("spin-thermal-polarization", { tempK: "0" })).toThrow("input");
    expect(() => run("spin-thermal-polarization", { levelGapEv: "-0.001" })).toThrow("input");
    expect(() => run("spin-thermal-polarization", { levelGapEv: "1000", tempK: "1" })).toThrow("toolarge");

    const dr = run("detuned-rabi") as { maxProbability: number; effectiveRabiMhz: number };
    expect(dr.maxProbability).toBeCloseTo(0.8, 10);
    expect(dr.effectiveRabiMhz).toBeCloseTo(11.1803398875, 9);
    expect(run("detuned-rabi", { detuningMhz: "0" })).toMatchObject({ maxProbability: 1, effectiveRabiMhz: 10 });
    expect((run("detuned-rabi", { rabiMhz: "3", detuningMhz: "4" }) as { maxProbability: number }).maxProbability).toBeCloseTo(0.36, 10);
    expect(() => run("detuned-rabi", { rabiMhz: "0" })).toThrow("input");
  });

  it("computes T1/T2 decay, photon frequency/wavelength and electron wavelength", () => {
    const t1 = run("qubit-t1") as { excitedPopulation: number; decayRatePerUs: number };
    expect(t1.excitedPopulation).toBeCloseTo(Math.exp(-0.5), 12);
    expect(t1.decayRatePerUs).toBeCloseTo(0.02, 12);
    expect(run("qubit-t1", { timeUs: "0" })).toMatchObject({ excitedPopulation: 1, decayRatePerUs: 0.02 });
    expect(() => run("qubit-t1", { t1Us: "0" })).toThrow("input");
    expect(() => run("qubit-t1", { timeUs: "-1" })).toThrow("input");

    const t2 = run("qubit-t2") as { coherence: number; dephasingRatePerUs: number };
    expect(t2.coherence).toBeCloseTo(Math.exp(-0.5), 12);
    expect(t2.dephasingRatePerUs).toBeCloseTo(0.025, 12);
    expect(() => run("qubit-t2", { t2Us: "0" })).toThrow("input");

    const pf = run("photon-frequency") as { frequencyThz: number; angularRadS: number };
    expect(pf.frequencyThz).toBeCloseTo(563.5196579, 6);
    expect(pf.angularRadS / (2 * Math.PI * pf.frequencyThz * 1e12)).toBeCloseTo(1, 12);
    expect(() => run("photon-frequency", { wavelengthNm: "0" })).toThrow("input");

    const pw = run("photon-wavelength") as { wavelengthNm: number; wavenumberPerCm: number };
    expect(pw.wavelengthNm).toBeCloseTo(599.584916, 5);
    expect(pw.wavenumberPerCm).toBeCloseTo(16678.20476, 3);
    // 频率与波长互逆：563.5196579 THz 对应 532 nm
    expect((run("photon-wavelength", { frequencyThz: "563.5196579" }) as { wavelengthNm: number }).wavelengthNm).toBeCloseTo(532, 6);
    expect(() => run("photon-wavelength", { frequencyThz: "0" })).toThrow("input");

    const ew = run("electron-wavelength") as { wavelengthPm: number; wavelengthNm: number };
    expect(ew.wavelengthPm).toBeCloseTo(12.26425966, 6);
    expect(ew.wavelengthNm).toBeCloseTo(0.01226425966, 8);
    // 电压 4 倍 → 波长 1/2
    expect((run("electron-wavelength", { accelerationVoltageKv: "40" }) as { wavelengthPm: number }).wavelengthPm).toBeCloseTo(6.132129831, 6);
    expect(() => run("electron-wavelength", { accelerationVoltageKv: "0" })).toThrow("input");
  });
});

describe("batch 33 biochemistry formulas", () => {
  it("computes absorbance conversions and enzyme kinetics", () => {
    const at = run("absorbance-transmission") as { transmittance: number; transmittancePercent: number };
    expect(at.transmittance).toBeCloseTo(0.1, 12);
    expect(at.transmittancePercent).toBeCloseTo(10, 10);
    expect(run("absorbance-transmission", { absorbance: "0" })).toMatchObject({ transmittance: 1, transmittancePercent: 100 });
    expect(run("absorbance-transmission", { absorbance: "2" })).toMatchObject({ transmittance: 0.01, transmittancePercent: 1 });
    expect(() => run("absorbance-transmission", { absorbance: "-0.1" })).toThrow("input");

    const ac = run("absorbance-concentration") as { concentrationM: number; concentrationUm: number };
    expect(ac.concentrationM).toBeCloseTo(5e-5, 12);
    expect(ac.concentrationUm).toBeCloseTo(50, 10);
    expect(run("absorbance-concentration", { absorbance: "0" })).toMatchObject({ concentrationM: 0, concentrationUm: 0 });
    expect(() => run("absorbance-concentration", { molarAbsorptivity: "0" })).toThrow("input");
    expect(() => run("absorbance-concentration", { pathCm: "0" })).toThrow("input");

    const et = run("enzyme-turnover") as { kcatPerS: number };
    expect(et.kcatPerS).toBeCloseTo(10, 10);
    expect((run("enzyme-turnover", { vmaxUmolMin: "60", enzymeUmol: "0.5" }) as { kcatPerS: number }).kcatPerS).toBeCloseTo(2, 10);
    expect(() => run("enzyme-turnover", { enzymeUmol: "0" })).toThrow("input");

    const ce = run("catalytic-efficiency") as { efficiencyPerMms: number; efficiencyPerMs: number };
    expect(ce.efficiencyPerMms).toBeCloseTo(100, 10);
    expect(ce.efficiencyPerMs).toBeCloseTo(100000, 6);
    expect(() => run("catalytic-efficiency", { kmMm: "0" })).toThrow("input");

    const ci = run("competitive-inhibition") as { alpha: number; relativeVelocity: number; inhibitionPercent: number };
    expect(ci.alpha).toBeCloseTo(3, 10);
    expect(ci.relativeVelocity).toBeCloseTo(0.6, 10);
    expect(ci.inhibitionPercent).toBeCloseTo(40, 10);
    // 无抑制剂时相对活性为 1、抑制率为 0
    expect(run("competitive-inhibition", { inhibitorUm: "0" })).toMatchObject({ alpha: 1, relativeVelocity: 1, inhibitionPercent: 0 });
    // 底物为 0 时相对活性为 1/α，抑制率为 1 − 1/α
    const zeroS = run("competitive-inhibition", { substrateUm: "0" }) as { relativeVelocity: number; inhibitionPercent: number };
    expect(zeroS.relativeVelocity).toBeCloseTo(1 / 3, 10);
    expect(zeroS.inhibitionPercent).toBeCloseTo((2 / 3) * 100, 9);
    expect(() => run("competitive-inhibition", { kiUm: "0" })).toThrow("input");
    expect(() => run("competitive-inhibition", { substrateUm: "-1" })).toThrow("input");

    const ak = run("competitive-apparent-km") as { alpha: number; apparentKmUm: number };
    expect(ak.alpha).toBeCloseTo(3, 10);
    expect(ak.apparentKmUm).toBeCloseTo(150, 10);
    expect(run("competitive-apparent-km", { inhibitorUm: "0" })).toMatchObject({ alpha: 1, apparentKmUm: 50 });
    expect(() => run("competitive-apparent-km", { inhibitorUm: "-1" })).toThrow("input");
  });

  it("computes specific activity, buffer ratio and mass for molarity", () => {
    expect((run("enzyme-specific-activity") as { specificActivityUmg: number }).specificActivityUmg).toBeCloseTo(250, 10);
    expect(run("enzyme-specific-activity", { activityU: "0" })).toMatchObject({ specificActivityUmg: 0 });
    expect(() => run("enzyme-specific-activity", { proteinMg: "0" })).toThrow("input");
    expect(() => run("enzyme-specific-activity", { activityU: "-1" })).toThrow("input");

    const br = run("buffer-ratio") as { baseToAcidRatio: number; baseFraction: number; acidFraction: number };
    expect(br.baseToAcidRatio).toBeCloseTo(Math.pow(10, 0.6), 12);
    expect(br.baseFraction).toBeCloseTo(0.7992399911, 9);
    expect(br.acidFraction).toBeCloseTo(0.2007600089, 9);
    expect(br.baseFraction + br.acidFraction).toBeCloseTo(1, 12);
    // pH = pKa 时碱酸比 1，各占一半
    expect(run("buffer-ratio", { ph: "7", pka: "7" })).toMatchObject({ baseToAcidRatio: 1, baseFraction: 0.5, acidFraction: 0.5 });
    expect(() => run("buffer-ratio", { ph: "15" })).toThrow("input");
    expect(() => run("buffer-ratio", { pka: "-1" })).toThrow("input");

    const mm = run("molarity-mass") as { massG: number; massMg: number };
    expect(mm.massG).toBeCloseTo(14.61, 10);
    expect(mm.massMg).toBeCloseTo(14610, 6);
    // 1 L 的 1 mol/L 氯化钠需要 58.44 g
    expect(run("molarity-mass", { concentrationM: "1", volumeMl: "1000", molarMassGmol: "58.44" })).toMatchObject({ massG: 58.44, massMg: 58440 });
    expect(() => run("molarity-mass", { molarMassGmol: "0" })).toThrow("input");
    expect(() => run("molarity-mass", { volumeMl: "0" })).toThrow("input");
  });
});

describe("batch 33 chemical formulas", () => {
  it("computes counterflow effectiveness, laminar pipe loss and stream mixing", () => {
    const cf = run("counterflow-effectiveness") as { effectiveness: number; effectivenessPercent: number };
    expect(cf.effectiveness).toBeCloseTo(0.8327950984, 9);
    expect(cf.effectivenessPercent).toBeCloseTo(83.27950984, 7);
    // Cr = 1 极限式 ε = NTU/(1 + NTU)
    expect((run("counterflow-effectiveness", { capacityRatio: "1" }) as { effectiveness: number }).effectiveness).toBeCloseTo(2.5 / 3.5, 12);
    expect(() => run("counterflow-effectiveness", { capacityRatio: "1.2" })).toThrow("input");
    expect(() => run("counterflow-effectiveness", { ntu: "0" })).toThrow("input");

    const lp = run("laminar-pipe-loss") as { pressureDropPa: number; pressureDropKpa: number };
    expect(lp.pressureDropPa).toBeCloseTo(4074.366543, 6);
    expect(lp.pressureDropKpa).toBeCloseTo(4.074366543, 9);
    // 管径加倍 → 压降降为 1/16
    expect((run("laminar-pipe-loss", { diameterMm: "20" }) as { pressureDropPa: number }).pressureDropPa).toBeCloseTo(4074.366543 / 16, 6);
    expect(() => run("laminar-pipe-loss", { viscosityPaS: "0" })).toThrow("input");
    expect(() => run("laminar-pipe-loss", { flowM3S: "0" })).toThrow("input");

    const mf = run("mass-fraction-mixing") as { totalMassFlowKgH: number; mixedFraction: number; mixedFractionPercent: number };
    expect(mf.totalMassFlowKgH).toBeCloseTo(400, 10);
    expect(mf.mixedFraction).toBeCloseTo(0.5, 10);
    expect(mf.mixedFractionPercent).toBeCloseTo(50, 9);
    // 两股流量相等、分数 0 与 1 → 混合分数 0.5
    expect((run("mass-fraction-mixing", { massFlow1KgH: "50", massFlow2KgH: "50", fraction1: "0", fraction2: "1" }) as { mixedFraction: number }).mixedFraction).toBeCloseTo(0.5, 12);
    expect(() => run("mass-fraction-mixing", { fraction1: "1.2" })).toThrow("input");
    expect(() => run("mass-fraction-mixing", { massFlow1KgH: "0", massFlow2KgH: "0" })).toThrow("input");
    expect(() => run("mass-fraction-mixing", { massFlow1KgH: "-1" })).toThrow("input");
  });

  it("computes dew pressure, Antoine water pressure and vapor composition", () => {
    const rd = run("raoult-dew-pressure") as { dewPressureKpa: number; liquidFrac1: number };
    expect(rd.dewPressureKpa).toBeCloseTo(26.31578947, 8);
    expect(rd.liquidFrac1).toBeCloseTo(0.2105263158, 9);
    expect(run("raoult-dew-pressure", { vaporFrac1: "1" })).toMatchObject({ dewPressureKpa: 50, liquidFrac1: 1 });
    expect(run("raoult-dew-pressure", { vaporFrac1: "0" })).toMatchObject({ dewPressureKpa: 20, liquidFrac1: 0 });
    expect(() => run("raoult-dew-pressure", { vaporFrac1: "1.1" })).toThrow("input");
    expect(() => run("raoult-dew-pressure", { psat1Kpa: "0" })).toThrow("input");

    const aw = run("antoine-water") as { pressureMmhg: number; pressureKpa: number };
    expect(aw.pressureMmhg).toBeCloseTo(760.0863692, 5);
    expect(aw.pressureKpa).toBeCloseTo(101.3365146, 5);
    // 温度升高压力单调上升
    const warm = run("antoine-water", { tempC: "80" }) as { pressureKpa: number };
    const hot = run("antoine-water", { tempC: "100" }) as { pressureKpa: number };
    expect(warm.pressureKpa).toBeLessThan(hot.pressureKpa);
    expect(warm.pressureKpa).toBeGreaterThan(40);
    expect(() => run("antoine-water", { tempC: "-60" })).toThrow("input");
    expect(() => run("antoine-water", { tempC: "301" })).toThrow("input");

    const rv = run("relative-volatility-y") as { vaporFracY: number; vaporFracPercent: number };
    expect(rv.vaporFracY).toBeCloseTo(0.5172413793, 10);
    expect(rv.vaporFracPercent).toBeCloseTo(51.72413793, 8);
    // α = 1 时 y = x；x = 1 时 y = 1
    expect((run("relative-volatility-y", { relativeVolatility: "1" }) as { vaporFracY: number }).vaporFracY).toBeCloseTo(0.3, 12);
    expect(run("relative-volatility-y", { liquidFracX: "1" })).toMatchObject({ vaporFracY: 1, vaporFracPercent: 100 });
    expect(() => run("relative-volatility-y", { relativeVolatility: "0" })).toThrow("input");
    expect(() => run("relative-volatility-y", { liquidFracX: "1.2" })).toThrow("input");
  });
});

describe("batch 33 microbiology formulas", () => {
  it("computes logistic growth, serial dilution and OD biomass", () => {
    const gl = run("growth-logistic") as { population: number; fractionOfCapacity: number };
    expect(gl.population).toBeCloseTo(999954134.9, 0);
    expect(gl.fractionOfCapacity).toBeCloseTo(0.9999541349, 9);
    // t = 0 时等于初始数量
    const start = run("growth-logistic", { timeH: "0" }) as { population: number; fractionOfCapacity: number };
    expect(start.population).toBeCloseTo(100000, 6);
    expect(start.fractionOfCapacity).toBeCloseTo(0.0001, 12);
    expect(() => run("growth-logistic", { carryingCapacity: "100000" })).toThrow("input");
    expect(() => run("growth-logistic", { carryingCapacity: "50000" })).toThrow("input");
    expect(() => run("growth-logistic", { growthRatePerH: "0" })).toThrow("input");
    expect(() => run("growth-logistic", { initialPopulation: "0" })).toThrow("input");

    const df = run("dilution-factor") as { totalDilutionFactor: number; log10Dilution: number };
    expect(df.totalDilutionFactor).toBeCloseTo(1000000, 6);
    expect(df.log10Dilution).toBeCloseTo(6, 10);
    expect(run("dilution-factor", { steps: "0" })).toMatchObject({ totalDilutionFactor: 1, log10Dilution: 0 });
    expect((run("dilution-factor", { dilutionPerStep: "2", steps: "10" }) as { totalDilutionFactor: number }).totalDilutionFactor).toBeCloseTo(1024, 8);
    expect(() => run("dilution-factor", { dilutionPerStep: "1" })).toThrow("input");
    expect(() => run("dilution-factor", { steps: "1.5" })).toThrow("input");
    expect(() => run("dilution-factor", { steps: "16" })).toThrow("input");

    const od = run("od-biomass") as { biomassGPerL: number; biomassMgPerL: number };
    expect(od.biomassGPerL).toBeCloseTo(0.875, 10);
    expect(od.biomassMgPerL).toBeCloseTo(875, 8);
    expect(run("od-biomass", { od600: "0" })).toMatchObject({ biomassGPerL: 0, biomassMgPerL: 0 });
    expect(() => run("od-biomass", { factorGPerLPerOd: "0" })).toThrow("input");
    expect(() => run("od-biomass", { od600: "-0.1" })).toThrow("input");
  });

  it("computes survival, D value, z correction, Monod substrate, OUR, productivity and yield", () => {
    const sf = run("survival-fraction") as { survivalFraction: number; survivalPercent: number; logReduction: number };
    expect(sf.survivalFraction).toBeCloseTo(0.01, 12);
    expect(sf.survivalPercent).toBeCloseTo(1, 10);
    expect(sf.logReduction).toBeCloseTo(2, 12);
    expect(run("survival-fraction", { timeMin: "0" })).toMatchObject({ survivalFraction: 1, survivalPercent: 100, logReduction: 0 });
    expect(() => run("survival-fraction", { dValueMin: "0" })).toThrow("input");
    expect(() => run("survival-fraction", { timeMin: "-1" })).toThrow("input");

    const dr = run("decimal-reduction-time") as { dValueMin: number; logReduction: number };
    expect(dr.dValueMin).toBeCloseTo(2, 10);
    expect(dr.logReduction).toBeCloseTo(2, 12);
    expect(() => run("decimal-reduction-time", { finalCount: "1000000" })).toThrow("input");
    expect(() => run("decimal-reduction-time", { initialCount: "0" })).toThrow("input");
    expect(() => run("decimal-reduction-time", { timeMin: "0" })).toThrow("input");

    const tz = run("thermal-z-correction") as { dValueMin: number; factor: number };
    expect(tz.factor).toBeCloseTo(3.9810717055, 9);
    expect(tz.dValueMin).toBeCloseTo(3.9810717055, 9);
    // 与参考温度相同 → 修正系数 1
    expect(run("thermal-z-correction", { tempC: "121" })).toMatchObject({ dValueMin: 1, factor: 1 });
    // 温度高于参考值 → 系数小于 1
    expect((run("thermal-z-correction", { tempC: "131" }) as { factor: number }).factor).toBeCloseTo(0.1, 12);
    expect(() => run("thermal-z-correction", { zC: "0" })).toThrow("input");
    expect(() => run("thermal-z-correction", { dRefMin: "0" })).toThrow("input");
    expect(() => run("thermal-z-correction", { tempC: "-3000" })).toThrow("toolarge");

    const ms = run("monod-substrate") as { substrateMgL: number };
    expect(ms.substrateMgL).toBeCloseTo(30, 10);
    expect(run("monod-substrate", { growthRatePerH: "0" })).toMatchObject({ substrateMgL: 0 });
    expect(() => run("monod-substrate", { growthRatePerH: "0.5" })).toThrow("input");
    expect(() => run("monod-substrate", { growthRatePerH: "0.6" })).toThrow("input");
    expect(() => run("monod-substrate", { ksMgL: "0" })).toThrow("input");

    const ou = run("oxygen-uptake") as { ourMmolLh: number; ourMgLh: number };
    expect(ou.ourMmolLh).toBeCloseTo(20, 10);
    expect(ou.ourMgLh).toBeCloseTo(640, 8);
    expect(run("oxygen-uptake", { specificOxygenUptake: "0" })).toMatchObject({ ourMmolLh: 0, ourMgLh: 0 });
    expect(() => run("oxygen-uptake", { biomassGPerL: "0" })).toThrow("input");

    const cp = run("cell-productivity") as { productivityGPerLh: number };
    expect(cp.productivityGPerLh).toBeCloseTo(0.5, 10);
    expect(run("cell-productivity", { finalBiomassGPerL: "0.5" })).toMatchObject({ productivityGPerLh: 0 });
    expect(() => run("cell-productivity", { finalBiomassGPerL: "0.1" })).toThrow("input");
    expect(() => run("cell-productivity", { timeH: "0" })).toThrow("input");

    const by = run("biomass-yield") as { yieldGG: number; yieldPercent: number };
    expect(by.yieldGG).toBeCloseTo(0.5, 10);
    expect(by.yieldPercent).toBeCloseTo(50, 9);
    expect(run("biomass-yield", { biomassGPerL: "0" })).toMatchObject({ yieldGG: 0, yieldPercent: 0 });
    expect(() => run("biomass-yield", { substrateGPerL: "0" })).toThrow("input");
    expect(() => run("biomass-yield", { biomassGPerL: "-1" })).toThrow("input");
  });
});

describe("batch 33 materials and cryptography formulas", () => {
  it("computes X-ray energy, stress intensity, microstrain and slab thermal resistance", () => {
    const xe = run("xray-photon-energy") as { energyKev: number; frequencyPHz: number };
    expect(xe.energyKev).toBeCloseTo(8.047786473, 8);
    expect(xe.frequencyPHz).toBeCloseTo(1945.946112, 5);
    // 波长加倍 → 能量减半、频率减半
    const xe2 = run("xray-photon-energy", { wavelengthPm: "308.12" }) as { energyKev: number; frequencyPHz: number };
    expect(xe2.energyKev).toBeCloseTo(xe.energyKev / 2, 8);
    expect(xe2.frequencyPHz).toBeCloseTo(xe.frequencyPHz / 2, 5);
    expect(() => run("xray-photon-energy", { wavelengthPm: "0" })).toThrow("input");

    const si = run("stress-intensity") as { stressIntensityMpaSqrtM: number };
    expect(si.stressIntensityMpaSqrtM).toBeCloseTo(6.277590162, 8);
    // 裂纹尺寸 4 倍 → K 加倍
    expect((run("stress-intensity", { crackSizeMm: "4" }) as { stressIntensityMpaSqrtM: number }).stressIntensityMpaSqrtM).toBeCloseTo(12.55518032, 7);
    expect(run("stress-intensity", { stressMpa: "0" })).toMatchObject({ stressIntensityMpaSqrtM: 0 });
    expect(() => run("stress-intensity", { crackSizeMm: "0" })).toThrow("input");
    expect(() => run("stress-intensity", { geometryFactor: "0" })).toThrow("input");
    expect(() => run("stress-intensity", { stressMpa: "-10" })).toThrow("input");

    const lm = run("linear-microstrain") as { strain: number; microstrain: number };
    expect(lm.strain).toBeCloseTo(1.2e-5, 12);
    expect(lm.microstrain).toBeCloseTo(12, 10);
    expect((run("linear-microstrain", { changeMm: "-0.012" }) as { microstrain: number }).microstrain).toBeCloseTo(-12, 10);
    expect(() => run("linear-microstrain", { originalMm: "0" })).toThrow("input");

    const tr = run("thermal-resistance-slab") as { thermalResistanceKW: number; conductanceWK: number };
    expect(tr.thermalResistanceKW).toBeCloseTo(0.004, 12);
    expect(tr.conductanceWK).toBeCloseTo(250, 8);
    // 厚度加倍 → 热阻加倍、热导减半
    const tr2 = run("thermal-resistance-slab", { thicknessMm: "20" }) as { thermalResistanceKW: number; conductanceWK: number };
    expect(tr2.thermalResistanceKW).toBeCloseTo(0.008, 12);
    expect(tr2.conductanceWK).toBeCloseTo(125, 8);
    expect(() => run("thermal-resistance-slab", { conductivityWmK: "0" })).toThrow("input");
    expect(() => run("thermal-resistance-slab", { areaM2: "0" })).toThrow("input");
  });

  it("computes modular exponentiation and extended Euclid with modular inverse", () => {
    const mp = run("modular-power") as { result: number; modulusBits: number };
    expect(mp.result).toBe(24);
    expect(mp.modulusBits).toBe(10);
    // 3^4 = 81 ≡ 1 (mod 5)
    expect(run("modular-power", { base: "3", exponent: "4", modulus: "5" })).toMatchObject({ result: 1, modulusBits: 3 });
    // 0^0 mod 1000 按快速幂实现返回 1
    expect((run("modular-power", { base: "0", exponent: "0" }) as { result: number }).result).toBe(1);
    // 负底数：(-2)^3 = −8 ≡ 2 (mod 5)
    expect((run("modular-power", { base: "-2", exponent: "3", modulus: "5" }) as { result: number }).result).toBe(2);
    // 指数 0 → 1 mod m
    expect((run("modular-power", { exponent: "0", modulus: "1" }) as { result: number }).result).toBe(0);
    expect(() => run("modular-power", { exponent: "-1" })).toThrow("input");
    expect(() => run("modular-power", { modulus: "0" })).toThrow("input");
    expect(() => run("modular-power", { base: "2.5" })).toThrow("input");
    expect(() => run("modular-power", { modulus: "1e20" })).toThrow("input");

    const ee = run("extended-euclid") as { gcd: number; inverseMod: number; bezoutX: number; bezoutY: number };
    expect(ee.gcd).toBe(1);
    expect(ee.inverseMod).toBe(2753);
    expect(ee.bezoutX).toBe(-367);
    expect(ee.bezoutY).toBe(2);
    // 贝祖等式 17·x + 3120·y = gcd 成立
    expect(17 * ee.bezoutX + 3120 * ee.bezoutY).toBe(ee.gcd);
    expect((17 * ee.inverseMod) % 3120).toBe(1);
    // 不互质时输出 gcd 与逆元 0
    const ng = run("extended-euclid", { a: "12", b: "18" }) as { gcd: number; inverseMod: number; bezoutX: number; bezoutY: number };
    expect(ng.gcd).toBe(6);
    expect(ng.inverseMod).toBe(0);
    expect(12 * ng.bezoutX + 18 * ng.bezoutY).toBe(6);
    expect(run("extended-euclid", { a: "1", b: "7" })).toMatchObject({ gcd: 1, inverseMod: 1 });
    expect(() => run("extended-euclid", { a: "0" })).toThrow("input");
    expect(() => run("extended-euclid", { b: "-1" })).toThrow("input");
    expect(() => run("extended-euclid", { a: "1.5" })).toThrow("input");
  });
});
