import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 30 geology formulas", () => {
  it("computes Archie saturation, decay age, geothermal gradient and lithostatic pressure", () => {
    const archie = run("archie-water-saturation") as { sw: number; swPercent: number };
    expect(archie.sw).toBeCloseTo(0.56568542, 7);
    expect(archie.swPercent).toBeCloseTo(56.568542, 5);
    expect(() => run("archie-water-saturation", { phi: "1" })).toThrow("input");
    expect(() => run("archie-water-saturation", { phi: "0" })).toThrow("input");

    const decay = run("decay-age") as { ageYears: number; ageMa: number; decayConstantPerYear: number };
    expect(decay.ageYears).toBeCloseTo(731203125.9, 1);
    expect(decay.ageMa).toBeCloseTo(731.203126, 4);
    expect(decay.decayConstantPerYear / 5.545177444479563e-10).toBeCloseTo(1, 10);
    expect((run("decay-age", { daughterToParent: "0" }) as { ageYears: number }).ageYears).toBe(0);
    expect(() => run("decay-age", { daughterToParent: "-0.1" })).toThrow("input");

    const geo = run("geothermal-gradient") as { gradientCPerKm: number; heatFlowMwM2: number };
    expect(geo.gradientCPerKm).toBeCloseTo(30, 9);
    expect(geo.heatFlowMwM2).toBeCloseTo(75, 9);

    const litho = run("lithostatic-pressure") as { lithostaticMpa: number; hydrostaticMpa: number };
    expect(litho.lithostaticMpa).toBeCloseTo(24.516625, 6);
    expect(litho.hydrostaticMpa).toBeCloseTo(9.80665, 6);
  });

  it("computes effective stress, critical angle, skin depth and Wenner resistivity", () => {
    expect((run("effective-stress") as { effectiveMpa: number }).effectiveMpa).toBeCloseTo(20, 9);
    expect(() => run("effective-stress", { porePressureMpa: "40" })).toThrow("input");

    const crit = run("critical-angle") as { criticalAngleDeg: number; sinCritical: number };
    expect(crit.criticalAngleDeg).toBeCloseTo(30, 9);
    expect(crit.sinCritical).toBeCloseTo(0.5, 12);
    // 高速射向低速无临界角
    expect(() => run("critical-angle", { upperVelocity: "4", lowerVelocity: "2" })).toThrow("input");
    // 上下速度相等时临界角为 90°
    expect((run("critical-angle", { lowerVelocity: "2" }) as { criticalAngleDeg: number }).criticalAngleDeg).toBeCloseTo(90, 6);

    const skin = run("seismic-skin-depth") as { skinDepthM: number; skinDepthKm: number };
    expect(skin.skinDepthM).toBeCloseTo(5032.92121, 4);
    expect(skin.skinDepthKm).toBeCloseTo(5.03292121, 6);
    expect((run("seismic-skin-depth", { frequencyHz: "100" }) as { skinDepthM: number }).skinDepthM).toBeCloseTo(503.292121, 4);

    expect((run("wenner-resistivity") as { apparentResistivityOhmM: number }).apparentResistivityOhmM).toBeCloseTo(31.4159265, 6);
  });

  it("computes Stokes settling and magnitude energy", () => {
    const stokes = run("stokes-settling") as { settlingVelocityMs: number; settlingMmPerS: number; reynolds: number };
    expect(stokes.settlingVelocityMs).toBeCloseTo(0.008989429, 9);
    expect(stokes.settlingMmPerS).toBeCloseTo(8.989429, 6);
    expect(stokes.reynolds).toBeCloseTo(0.8989429, 7);
    // 颗粒密度不大于流体时不会沉降
    expect(() => run("stokes-settling", { particleDensity: "1000" })).toThrow("input");
    // 粒径加倍、沉降速度变为 4 倍
    expect((run("stokes-settling", { diameterM: "0.0002" }) as { settlingVelocityMs: number }).settlingVelocityMs).toBeCloseTo(
      4 * 0.008989429,
      8,
    );

    const mag = run("magnitude-energy") as { energyJ: number; tntTons: number };
    expect(mag.energyJ).toBeCloseTo(1.995262314968e12, -1);
    expect(mag.tntTons).toBeCloseTo(476.87914, 4);
    // 每增加 1 级能量约 10^1.5 ≈ 31.6 倍
    const m6 = run("magnitude-energy", { magnitude: "6" }) as { energyJ: number };
    expect(m6.energyJ / mag.energyJ).toBeCloseTo(31.6227766, 5);
    expect(() => run("magnitude-energy", { magnitude: "20" })).toThrow("input");
  });
});

describe("batch 30 agronomy formulas", () => {
  it("computes VPD, GDD, soil moisture and irrigation demand", () => {
    const vpd = run("vpd") as { esKpa: number; eaKpa: number; vpdKpa: number };
    expect(vpd.esKpa).toBeCloseTo(3.1677777, 6);
    expect(vpd.eaKpa).toBeCloseTo(1.9006666, 6);
    expect(vpd.vpdKpa).toBeCloseTo(1.2671111, 6);
    expect(() => run("vpd", { relativeHumidityPercent: "101" })).toThrow("input");
    expect(() => run("vpd", { relativeHumidityPercent: "0" })).toThrow("input");
    // 饱和时 VPD 为 0
    expect((run("vpd", { relativeHumidityPercent: "100" }) as { vpdKpa: number }).vpdKpa).toBeCloseTo(0, 12);

    const gdd = run("gdd") as { gdd: number; meanTempC: number };
    expect(gdd.gdd).toBeCloseTo(14, 9);
    expect(gdd.meanTempC).toBeCloseTo(24, 9);
    // 低于基点温度时积温为 0
    expect((run("gdd", { tMax: "15", tMin: "5", tBase: "10" }) as { gdd: number }).gdd).toBe(0);
    expect(() => run("gdd", { tMax: "10", tMin: "20" })).toThrow("input");

    const soil = run("soil-moisture") as { volumetric: number; porosity: number; saturationPercent: number };
    expect(soil.volumetric).toBeCloseTo(0.28, 10);
    expect(soil.porosity).toBeCloseTo(0.4716981, 7);
    expect(soil.saturationPercent).toBeCloseTo(59.36, 6);
    expect(() => run("soil-moisture", { bulkDensity: "2.65" })).toThrow("input");
    expect(() => run("soil-moisture", { gravimetric: "-0.1" })).toThrow("input");

    const irr = run("irrigation-water") as { etcMmPerDay: number; netM3PerDay: number; grossM3PerDay: number };
    expect(irr.etcMmPerDay).toBeCloseTo(4, 9);
    expect(irr.netM3PerDay).toBeCloseTo(40, 9);
    expect(irr.grossM3PerDay).toBeCloseTo(47.0588235, 6);
    expect(() => run("irrigation-water", { efficiencyPercent: "0" })).toThrow("input");
    expect(() => run("irrigation-water", { efficiencyPercent: "120" })).toThrow("input");
  });

  it("computes PAR/DLI, dew point, wind chill and SCS-CN runoff", () => {
    const par = run("par-dli") as { dli: number; parWm2: number };
    expect(par.dli).toBeCloseTo(34.56, 9);
    expect(par.parWm2).toBeCloseTo(175.0547046, 6);
    expect(() => run("par-dli", { lightHours: "25" })).toThrow("input");

    expect((run("dew-point") as { dewPointC: number }).dewPointC).toBeCloseTo(16.6956218, 6);
    // 相对湿度 100% 时露点等于气温
    expect((run("dew-point", { relativeHumidityPercent: "100" }) as { dewPointC: number }).dewPointC).toBeCloseTo(25, 9);

    expect((run("wind-chill") as { windChillC: number }).windChillC).toBeCloseTo(-19.520498, 5);
    expect(() => run("wind-chill", { windKmh: "0" })).toThrow("input");

    const cn = run("runoff-cn") as { storageMm: number; runoffMm: number };
    expect(cn.storageMm).toBeCloseTo(84.6666667, 6);
    expect(cn.runoffMm).toBeCloseTo(9.2871272, 6);
    // 降雨不超过初损时无径流
    expect((run("runoff-cn", { rainfallMm: "10" }) as { runoffMm: number }).runoffMm).toBe(0);
    // CN = 100（不透水面）时全部产流
    expect((run("runoff-cn", { curveNumber: "100" }) as { runoffMm: number }).runoffMm).toBeCloseTo(50, 9);
    expect(() => run("runoff-cn", { curveNumber: "0" })).toThrow("input");
    expect(() => run("runoff-cn", { curveNumber: "101" })).toThrow("input");
  });
});

describe("batch 30 quantum formulas", () => {
  it("computes oscillator levels and square-well transitions", () => {
    const ho = run("harmonic-oscillator") as { energyJ: number; energyEv: number };
    expect(ho.energyJ / 9.939105225e-20).toBeCloseTo(1, 12);
    expect(ho.energyEv).toBeCloseTo(0.62035015, 8);
    // 基态零点能 (n = 0)
    expect((run("harmonic-oscillator", { n: "0" }) as { energyEv: number }).energyEv).toBeCloseTo(0.20678338, 8);
    expect(() => run("harmonic-oscillator", { n: "1.5" })).toThrow("input");
    expect(() => run("harmonic-oscillator", { n: "-1" })).toThrow("input");

    const well = run("square-well-transition") as { energyGapEv: number; wavelengthNm: number };
    expect(well.energyGapEv).toBeCloseTo(1.1280905, 7);
    expect(well.wavelengthNm).toBeCloseTo(1099.0625, 3);
    expect(() => run("square-well-transition", { nFrom: "2", nTo: "2" })).toThrow("input");
    expect(() => run("square-well-transition", { nFrom: "2", nTo: "1" })).toThrow("input");
    expect(() => run("square-well-transition", { lengthNm: "0" })).toThrow("input");
  });

  it("computes Rabi oscillation and Larmor frequency", () => {
    const rabi = run("rabi-oscillation") as { effectiveRabiMhz: number; probability: number };
    expect(rabi.effectiveRabiMhz).toBeCloseTo(10, 12);
    // 共振 π/2 脉冲（t = 1/(4f) = 0.025 μs）概率 0.5
    expect(rabi.probability).toBeCloseTo(0.5, 12);
    // 失谐降低最大跃迁概率
    const detuned = run("rabi-oscillation", { detuningMhz: "10" }) as { effectiveRabiMhz: number; probability: number };
    expect(detuned.effectiveRabiMhz).toBeCloseTo(Math.SQRT2 * 10, 10);
    expect(detuned.probability).toBeLessThan(0.5);
    expect(detuned.probability).toBeGreaterThan(0);
    expect(() => run("rabi-oscillation", { rabiMhz: "0" })).toThrow("input");
    expect(() => run("rabi-oscillation", { timeUs: "-1" })).toThrow("input");

    const larmor = run("larmor-frequency") as { frequencyMhz: number; angularRadS: number };
    expect(larmor.frequencyMhz).toBeCloseTo(127.7324356, 6);
    expect(larmor.angularRadS).toBeCloseTo(8.0256656e8, -2);
    expect(() => run("larmor-frequency", { fieldT: "0" })).toThrow("input");
  });
});

describe("batch 30 chemical engineering formulas", () => {
  it("computes counterflow effectiveness-NTU and binary dew pressure", () => {
    expect((run("effectiveness-ntu") as { effectiveness: number }).effectiveness).toBeCloseTo(0.8327951, 7);
    // Cr = 1 极限 NTU/(1 + NTU)
    expect((run("effectiveness-ntu", { capacityRatio: "1", ntu: "3" }) as { effectiveness: number }).effectiveness).toBeCloseTo(0.75, 12);
    expect(() => run("effectiveness-ntu", { capacityRatio: "1.1" })).toThrow("input");
    expect(() => run("effectiveness-ntu", { ntu: "0" })).toThrow("input");

    const dew = run("dew-pressure") as { dewPressureKpa: number; liquidX1Percent: number };
    expect(dew.dewPressureKpa).toBeCloseTo(52.6315789, 6);
    expect(dew.liquidX1Percent).toBeCloseTo(21.0526316, 6);
    expect(() => run("dew-pressure", { y1: "1" })).toThrow("input");
    expect(() => run("dew-pressure", { y1: "0" })).toThrow("input");
    expect(() => run("dew-pressure", { p1SatKpa: "0" })).toThrow("input");
  });

  it("computes Langmuir adsorption and adiabatic mixing of two streams", () => {
    const lang = run("langmuir-adsorption") as { qeMgPerG: number; coveragePercent: number };
    expect(lang.qeMgPerG).toBeCloseTo(83.3333333, 6);
    expect(lang.coveragePercent).toBeCloseTo(83.3333333, 6);
    // 浓度趋近 0 时吸附量与覆盖率趋近 0
    expect((run("langmuir-adsorption", { concentration: "0" }) as { qeMgPerG: number }).qeMgPerG).toBe(0);
    expect(() => run("langmuir-adsorption", { qMax: "0" })).toThrow("input");

    const mix = run("mixing-streams") as { totalFlow: number; mixedFraction: number; mixedTempC: number };
    expect(mix.totalFlow).toBeCloseTo(150, 9);
    expect(mix.mixedFraction).toBeCloseTo(0.3, 12);
    expect(mix.mixedTempC).toBeCloseTo(60, 9);
    // 第二股流量为 0 时结果等于第一股
    const single = run("mixing-streams", { flow2: "0" }) as { mixedFraction: number; mixedTempC: number };
    expect(single.mixedFraction).toBeCloseTo(0.2, 12);
    expect(single.mixedTempC).toBeCloseTo(80, 9);
    expect(() => run("mixing-streams", { flow1: "0", flow2: "0" })).toThrow("input");
    expect(() => run("mixing-streams", { fraction1: "1.2" })).toThrow("input");
  });
});

describe("batch 30 pharmacokinetics formulas", () => {
  it("computes bioavailability, MRT and average steady-state concentration", () => {
    const bio = run("pk-bioavailability") as { bioavailabilityPercent: number; bioavailabilityFraction: number };
    expect(bio.bioavailabilityPercent).toBeCloseTo(20, 9);
    expect(bio.bioavailabilityFraction).toBeCloseTo(0.2, 12);
    // 同剂量、同 AUC 时 F = 100%
    const full = run("pk-bioavailability", { aucOral: "100", doseOral: "100" }) as { bioavailabilityPercent: number };
    expect(full.bioavailabilityPercent).toBeCloseTo(100, 9);
    expect(() => run("pk-bioavailability", { aucIv: "0" })).toThrow("input");

    const mrt = run("pk-mrt") as { eliminationRate: number; mrtH: number };
    expect(mrt.eliminationRate).toBeCloseTo(0.0866434, 7);
    expect(mrt.mrtH).toBeCloseTo(11.5415603, 6);
    expect((run("pk-mrt", { halfLifeH: "4" }) as { mrtH: number }).mrtH).toBeCloseTo(5.7707802, 6);
    expect(() => run("pk-mrt", { halfLifeH: "0" })).toThrow("input");

    const avg = run("pk-average-concentration") as { averageConcMgL: number; dosingRateMgPerH: number };
    expect(avg.dosingRateMgPerH).toBeCloseTo(4.1666667, 6);
    expect(avg.averageConcMgL).toBeCloseTo(0.8333333, 6);
    expect(() => run("pk-average-concentration", { bioavailabilityPercent: "0" })).toThrow("input");
    expect(() => run("pk-average-concentration", { intervalH: "0" })).toThrow("input");
  });
});

describe("batch 30 materials formulas", () => {
  it("computes Hall-Petch, lever rule, sheet resistance and diffusion length", () => {
    expect((run("hall-petch") as { yieldStrengthMpa: number }).yieldStrengthMpa).toBeCloseTo(258.113883, 5);
    // 晶粒细化到 1/4 时强化项加倍
    expect((run("hall-petch", { grainSizeUm: "2.5" }) as { yieldStrengthMpa: number }).yieldStrengthMpa).toBeCloseTo(100 + 316.227766, 4);
    expect(() => run("hall-petch", { grainSizeUm: "0" })).toThrow("input");

    const lever = run("lever-rule") as { fractionAlphaPercent: number; fractionBetaPercent: number };
    expect(lever.fractionAlphaPercent).toBeCloseTo(57.1428571, 6);
    expect(lever.fractionBetaPercent).toBeCloseTo(42.8571429, 6);
    // C0 等于边界时仅两相之一
    expect((run("lever-rule", { c0: "0.1" }) as { fractionAlphaPercent: number }).fractionAlphaPercent).toBeCloseTo(100, 9);
    expect(() => run("lever-rule", { c0: "0.9" })).toThrow("input");
    expect(() => run("lever-rule", { c0: "0.05" })).toThrow("input");
    expect(() => run("lever-rule", { cAlpha: "0.8", cBeta: "0.8" })).toThrow("input");

    const sheet = run("sheet-resistance") as { sheetResistanceOhm: number; sheetResistanceMilliOhm: number };
    expect(sheet.sheetResistanceOhm).toBeCloseTo(4.8571429e-4, 9);
    expect(sheet.sheetResistanceMilliOhm).toBeCloseTo(0.4857143, 6);
    expect((run("sheet-resistance", { thicknessUm: "70" }) as { sheetResistanceOhm: number }).sheetResistanceOhm).toBeCloseTo(2.4285714e-4, 9);
    expect(() => run("sheet-resistance", { thicknessUm: "0" })).toThrow("input");

    const dl = run("diffusion-length") as { lengthM: number; lengthUm: number };
    expect(dl.lengthM).toBeCloseTo(6e-5, 12);
    expect(dl.lengthUm).toBeCloseTo(60, 9);
    expect((run("diffusion-length", { timeS: "0" }) as { lengthM: number }).lengthM).toBe(0);
    expect((run("diffusion-length", { timeS: "14400" }) as { lengthUm: number }).lengthUm).toBeCloseTo(120, 9);
    expect(() => run("diffusion-length", { diffusivityM2S: "0" })).toThrow("input");
  });
});

describe("batch 30 biology formulas", () => {
  it("computes GC skew, motif search, protein extinction and codon usage", () => {
    const gc = run("gc-skew") as { gcPercent: number; gcSkewPercent: number; length: number };
    expect(gc.length).toBe(13);
    expect(gc.gcPercent).toBeCloseTo(53.8461538, 6);
    expect(gc.gcSkewPercent).toBeCloseTo(14.2857143, 6);
    // 仅 A/T 序列无 GC，应提示错误
    expect(() => run("gc-skew", { sequence: "AAATTT" })).toThrow("input");
    expect(() => run("gc-skew", { sequence: "ATGCX" })).toThrow("input");

    const motif = run("motif-search") as { count: number; firstPosition: number };
    expect(motif.count).toBe(3);
    expect(motif.firstPosition).toBe(1);
    // 允许重叠：AAAA 中查找 AA 得 3 次
    expect(run("motif-search", { sequence: "AAAA", motif: "AA" })).toMatchObject({ count: 3, firstPosition: 1 });
    // 未找到时计数与位置均为 0
    expect(run("motif-search", { motif: "GGG" })).toMatchObject({ count: 0, firstPosition: 0 });
    // 基序比序列长也返回 0
    expect(run("motif-search", { sequence: "ATG", motif: "ATGG" })).toMatchObject({ count: 0, firstPosition: 0 });

    const protein = run("protein-extinction") as { extinctionCoeff: number; estMwDa: number; concentrationMgPerMl: number };
    expect(protein.extinctionCoeff).toBe(7240);
    expect(protein.estMwDa).toBe(880);
    expect(protein.concentrationMgPerMl).toBeCloseTo(0.06077348, 7);
    // 没有 W/Y/C 时消光系数为 0，应报错
    expect(() => run("protein-extinction", { sequence: "AAAA" })).toThrow("input");
    expect(() => run("protein-extinction", { sequence: "WY1" })).toThrow("input");
    expect(() => run("protein-extinction", { a280: "-0.1" })).toThrow("input");

    const codon = run("codon-usage") as { codonCount: number; stopCodons: number; gc3Percent: number };
    expect(codon.codonCount).toBe(13);
    expect(codon.stopCodons).toBe(2);
    expect(codon.gc3Percent).toBeCloseTo(61.5384615, 5);
    expect(() => run("codon-usage", { sequence: "ATGG" })).toThrow("input");
  });
});

describe("batch 30 aerospace formulas", () => {
  it("computes dynamic pressure, Mach number and stagnation temperature", () => {
    const dq = run("dynamic-pressure") as { qPa: number; qKpa: number };
    expect(dq.qPa).toBeCloseTo(38281.25, 6);
    expect(dq.qKpa).toBeCloseTo(38.28125, 6);
    // 速度加倍动压变为 4 倍
    expect((run("dynamic-pressure", { velocityMs: "500" }) as { qPa: number }).qPa).toBeCloseTo(4 * 38281.25, 4);
    expect(() => run("dynamic-pressure", { velocityMs: "0" })).toThrow("input");

    const mach = run("mach-number") as { speedOfSoundMs: number; mach: number };
    expect(mach.speedOfSoundMs).toBeCloseTo(340.2922869, 5);
    expect(mach.mach).toBeCloseTo(0.73466255, 7);
    expect(() => run("mach-number", { gamma: "1" })).toThrow("input");
    expect(() => run("mach-number", { gamma: "2.5" })).toThrow("input");
    expect(() => run("mach-number", { tempK: "0" })).toThrow("input");

    const stag = run("stagnation-temperature") as { stagnationK: number; stagnationC: number };
    expect(stag.stagnationK).toBeCloseTo(450, 9);
    expect(stag.stagnationC).toBeCloseTo(176.85, 9);
    // M = 0 时总温等于静温
    expect((run("stagnation-temperature", { mach: "0" }) as { stagnationK: number }).stagnationK).toBeCloseTo(250, 9);
    expect(() => run("stagnation-temperature", { mach: "-0.5" })).toThrow("input");
    expect(() => run("stagnation-temperature", { gamma: "1" })).toThrow("input");
  });
});
