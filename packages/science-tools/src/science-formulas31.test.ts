import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 31 geology formulas", () => {
  it("computes Bouguer slab, density porosity, Darcy velocity and slope factor of safety", () => {
    expect((run("bouguer-slab") as { slabCorrectionMgal: number }).slabCorrectionMgal).toBeCloseTo(11.1968756, 5);
    // 厚度加倍 → 校正值加倍
    expect((run("bouguer-slab", { thicknessM: "200" }) as { slabCorrectionMgal: number }).slabCorrectionMgal).toBeCloseTo(22.3937512, 5);
    expect(() => run("bouguer-slab", { thicknessM: "0" })).toThrow("input");

    expect((run("porosity-density") as { porosityPercent: number }).porosityPercent).toBeCloseTo(11.3207547, 6);
    expect((run("porosity-density", { bulkDensity: "2.65" }) as { porosityPercent: number }).porosityPercent).toBe(0);
    // 体积密度大于骨架密度不物理
    expect(() => run("porosity-density", { bulkDensity: "2.7" })).toThrow("input");

    const darcy = run("darcy-velocity") as { hydraulicGradient: number; darcyVelocityMs: number; seepageVelocityMs: number };
    expect(darcy.hydraulicGradient).toBeCloseTo(0.02, 12);
    expect(darcy.darcyVelocityMs).toBeCloseTo(2e-7, 15);
    expect(darcy.seepageVelocityMs).toBeCloseTo(1e-6, 14);
    expect(() => run("darcy-velocity", { effectivePorosity: "1.5" })).toThrow("input");
    expect(() => run("darcy-velocity", { effectivePorosity: "0" })).toThrow("input");

    expect((run("slope-factor") as { factorOfSafety: number }).factorOfSafety).toBeCloseTo(1.25660012, 6);
    // 无黏聚力时退化为 tanφ/tanβ
    expect((run("slope-factor", { cohesionKpa: "0" }) as { factorOfSafety: number }).factorOfSafety).toBeCloseTo(1, 9);
    expect(() => run("slope-factor", { slopeAngleDeg: "90" })).toThrow("input");
    expect(() => run("slope-factor", { frictionAngleDeg: "90" })).toThrow("input");
  });

  it("computes transmissivity, refraction depth, elastic wave velocities and geothermal temperature", () => {
    const tr = run("hydraulic-conductivity") as { transmissivityM2S: number; transmissivityM2Day: number };
    expect(tr.transmissivityM2S).toBeCloseTo(2e-4, 12);
    expect(tr.transmissivityM2Day).toBeCloseTo(17.28, 9);

    const refr = run("refraction-depth") as { depthM: number; criticalAngleDeg: number };
    expect(refr.depthM).toBeCloseTo(230.9401077, 4);
    expect(refr.criticalAngleDeg).toBeCloseTo(30, 8);
    // 下层速度不高于上层时不存在折射波
    expect(() => run("refraction-depth", { upperVelocity: "4", lowerVelocity: "4" })).toThrow("input");

    const pw = run("pwave-velocity") as { vpMs: number; vsMs: number; poissonRatio: number };
    expect(pw.vpMs).toBeCloseTo(5610.8360769, 4);
    expect(pw.vsMs).toBeCloseTo(3333.3333333, 4);
    expect(pw.poissonRatio).toBeCloseTo(0.22727273, 8);
    expect(() => run("pwave-velocity", { densityKgM3: "0" })).toThrow("input");

    const gt = run("geotherm-temperature") as { temperatureC: number; temperatureK: number };
    expect(gt.temperatureC).toBeCloseTo(65, 9);
    expect(gt.temperatureK).toBeCloseTo(338.15, 9);
    // 深度 0 时为地表温度
    expect((run("geotherm-temperature", { depthM: "0" }) as { temperatureC: number }).temperatureC).toBeCloseTo(15, 9);
  });

  it("computes Kozeny permeability and seismic moment magnitude", () => {
    const kz = run("kozeny-permeability") as { permeabilityM2: number; permeabilityDarcy: number };
    expect(kz.permeabilityM2 / 1.2244897959183672e-11).toBeCloseTo(1, 10);
    expect(kz.permeabilityDarcy).toBeCloseTo(12.407142, 5);
    expect(() => run("kozeny-permeability", { porosity: "1" })).toThrow("input");
    expect(() => run("kozeny-permeability", { porosity: "0" })).toThrow("input");

    const sm = run("seismic-moment") as { seismicMomentNm: number; momentMagnitude: number };
    expect(sm.seismicMomentNm).toBeCloseTo(6e18, -12);
    expect(sm.momentMagnitude).toBeCloseTo(6.4521008, 6);
    // 滑动量 ×10 时 M0 ×10，Mw 增加 2/3
    const bigger = run("seismic-moment", { slipM: "20" }) as { momentMagnitude: number };
    expect(bigger.momentMagnitude - sm.momentMagnitude).toBeCloseTo(2 / 3, 9);
    expect(() => run("seismic-moment", { slipM: "0" })).toThrow("input");
  });
});

describe("batch 31 agronomy formulas", () => {
  it("computes absolute humidity, planting density, seed rate and NPK blend", () => {
    expect((run("absolute-humidity") as { absoluteHumidityGm3: number }).absoluteHumidityGm3).toBeCloseTo(13.814337, 5);
    // 饱和时（RH=100%）25 ℃ 绝对湿度约 23.02 g/m³
    expect((run("absolute-humidity", { relativeHumidityPercent: "100" }) as { absoluteHumidityGm3: number }).absoluteHumidityGm3).toBeCloseTo(23.025, 2);
    expect(() => run("absolute-humidity", { relativeHumidityPercent: "0" })).toThrow("input");

    const pd = run("plant-density") as { plantsPerHa: number; plantsPerMu: number };
    expect(pd.plantsPerHa).toBeCloseTo(80000, 6);
    expect(pd.plantsPerMu).toBeCloseTo(5333.336, 2);
    expect(() => run("plant-density", { rowSpacingCm: "0" })).toThrow("input");

    const sr = run("seed-rate") as { seedRateKgHa: number; seedRateKgMu: number };
    expect(sr.seedRateKgHa).toBeCloseTo(3.6281179, 6);
    expect(sr.seedRateKgMu).toBeCloseTo(0.2418745, 6);
    // 发芽率 100%、净度 100% 时播种量最小
    expect((run("seed-rate", { germinationPercent: "100", purityPercent: "100" }) as { seedRateKgHa: number }).seedRateKgHa).toBeCloseTo(3.2, 9);
    expect(() => run("seed-rate", { germinationPercent: "0" })).toThrow("input");

    const fert = run("fertilizer-npk") as { blendKgPerHa: number; suppliedNKgPerHa: number; suppliedP2O5KgPerHa: number; suppliedK2OKgPerHa: number };
    expect(fert.blendKgPerHa).toBeCloseTo(800, 9);
    expect(fert.suppliedNKgPerHa).toBeCloseTo(120, 9);
    expect(fert.suppliedP2O5KgPerHa).toBeCloseTo(120, 9);
    expect(fert.suppliedK2OKgPerHa).toBeCloseTo(120, 9);
    // 某养分需求为 0 且复合肥中不含该养分时仍可计算
    expect(run("fertilizer-npk", { p2o5KgPerHa: "0", k2oKgPerHa: "0", blendP2O5Percent: "0", blendK2OPercent: "0" })).toMatchObject({
      blendKgPerHa: 800,
      suppliedP2O5KgPerHa: 0,
      suppliedK2OKgPerHa: 0,
    });
    // 需要某养分但复合肥中含量为 0 → 无法满足
    expect(() => run("fertilizer-npk", { blendP2O5Percent: "0" })).toThrow("input");
    expect(() => run("fertilizer-npk", { nKgPerHa: "0", p2o5KgPerHa: "0", k2oKgPerHa: "0" })).toThrow("input");
    expect(() => run("fertilizer-npk", { blendNPercent: "120" })).toThrow("input");
  });

  it("computes pan evaporation, soil water deficit, Q10 respiration and stage days", () => {
    expect((run("evaporation-pan") as { et0MmPerDay: number }).et0MmPerDay).toBeCloseTo(4.8, 9);
    expect(() => run("evaporation-pan", { panCoefficient: "0" })).toThrow("input");

    const swd = run("soil-water-deficit") as { deficitMm: number; waterQuotaM3Ha: number };
    expect(swd.deficitMm).toBeCloseTo(40, 9);
    expect(swd.waterQuotaM3Ha).toBeCloseTo(400, 9);
    // 当前含水率等于田间持水量时亏缺为 0
    expect((run("soil-water-deficit", { currentMoisture: "0.3" }) as { deficitMm: number }).deficitMm).toBe(0);
    expect(() => run("soil-water-deficit", { currentMoisture: "0.4" })).toThrow("input");
    expect(() => run("soil-water-deficit", { fieldCapacity: "1.2" })).toThrow("input");

    const rq = run("respiration-q10") as { emissionRate: number; temperatureFactor: number };
    expect(rq.emissionRate).toBeCloseTo(10, 9);
    expect(rq.temperatureFactor).toBeCloseTo(2, 12);
    // 温度等于参考温度时倍率为 1
    expect((run("respiration-q10", { tempC: "20" }) as { emissionRate: number }).emissionRate).toBeCloseTo(5, 9);
    expect(() => run("respiration-q10", { q10: "0" })).toThrow("input");

    expect((run("gdd-stage-days") as { daysToStage: number }).daysToStage).toBeCloseTo(80, 9);
    expect(() => run("gdd-stage-days", { dailyGdd: "0" })).toThrow("input");
  });
});

describe("batch 31 materials formulas", () => {
  it("computes Avrami, Drude conductivity, Hall density, thermal diffusivity, Griffith stress and Schmid factor", () => {
    const av = run("avrami-fraction") as { fraction: number; percent: number };
    expect(av.fraction).toBeCloseTo(0.09516258, 8);
    expect(av.percent).toBeCloseTo(9.516258, 5);
    // 速率常数为 0 时不发生相变
    expect((run("avrami-fraction", { rateConstant: "0" }) as { fraction: number }).fraction).toBe(0);
    expect(() => run("avrami-fraction", { exponent: "0" })).toThrow("input");

    const dr = run("drude-conductivity") as { conductivitySm: number; resistivityOhmM: number };
    expect(dr.conductivitySm).toBeCloseTo(2817940.3, 0);
    expect(dr.resistivityOhmM).toBeCloseTo(3.5486912e-7, 13);
    expect(() => run("drude-conductivity", { relaxationTimeFs: "0" })).toThrow("input");

    const hall = run("hall-carrier-density") as { hallCoefficient: number; carrierDensityM3: number };
    expect(hall.hallCoefficient).toBeCloseTo(0.002, 12);
    expect(hall.carrierDensityM3 / 3.1207545372303814e21).toBeCloseTo(1, 10);
    expect(() => run("hall-carrier-density", { bFieldT: "0" })).toThrow("input");

    const td = run("thermal-diffusivity") as { diffusivityM2S: number; diffusivityMm2S: number };
    expect(td.diffusivityM2S).toBeCloseTo(1.2820513e-5, 11);
    expect(td.diffusivityMm2S).toBeCloseTo(12.820513, 5);
    expect(() => run("thermal-diffusivity", { specificHeat: "0" })).toThrow("input");

    expect((run("griffith-stress") as { fractureStressMpa: number }).fractureStressMpa).toBeCloseTo(66.755812, 5);
    // 裂纹尺寸变为 4 倍时断裂应力减半
    expect((run("griffith-stress", { flawSizeUm: "40" }) as { fractureStressMpa: number }).fractureStressMpa).toBeCloseTo(66.755812 / 2, 4);
    expect(() => run("griffith-stress", { surfaceEnergyJm2: "0" })).toThrow("input");

    const rss = run("resolved-shear-stress") as { schmidFactor: number; resolvedShearMpa: number };
    expect(rss.schmidFactor).toBeCloseTo(0.4330127, 8);
    expect(rss.resolvedShearMpa).toBeCloseTo(43.30127, 5);
    expect(() => run("resolved-shear-stress", { phiDeg: "0" })).toThrow("input");
    expect(() => run("resolved-shear-stress", { lambdaDeg: "95" })).toThrow("input");
  });
});

describe("batch 31 chemical, pharmacokinetics and quantum formulas", () => {
  it("computes Schmidt, Peclet, Damkohler and sensible heat", () => {
    expect((run("schmidt-number") as { schmidt: number }).schmidt).toBeCloseTo(1000, 6);
    expect(() => run("schmidt-number", { massDiffusivityM2S: "0" })).toThrow("input");

    expect((run("peclet-number") as { peclet: number }).peclet).toBeCloseTo(10000, 6);
    expect((run("peclet-number", { velocityMs: "0" }) as { peclet: number }).peclet).toBe(0);
    expect(() => run("peclet-number", { lengthM: "0" })).toThrow("input");

    const da = run("damkohler-number") as { damkohler: number; conversionPercent: number };
    expect(da.damkohler).toBeCloseTo(5, 9);
    expect(da.conversionPercent).toBeCloseTo(83.3333333, 6);
    expect((run("damkohler-number", { rateConstant: "0" }) as { conversionPercent: number }).conversionPercent).toBe(0);
    expect(() => run("damkohler-number", { flowLPerH: "0" })).toThrow("input");

    const sh = run("sensible-heat") as { dutyKw: number; dutyKjPerH: number };
    expect(sh.dutyKjPerH).toBeCloseTo(83600, 6);
    expect(sh.dutyKw).toBeCloseTo(23.2222222, 6);
    // 负温差对应放热（负负荷）
    expect((run("sensible-heat", { deltaTK: "-20" }) as { dutyKw: number }).dutyKw).toBeCloseTo(-23.2222222, 6);
  });

  it("computes Vss, extrapolated AUC and relative bioavailability", () => {
    expect((run("pk-vss") as { vssL: number }).vssL).toBeCloseTo(57.708, 9);
    expect(() => run("pk-vss", { mrtH: "0" })).toThrow("input");

    const auc = run("pk-auc-extrapolated") as { extrapolatedAuc: number; tailAuc: number; tailPercent: number };
    expect(auc.tailAuc).toBeCloseTo(23.0831207, 6);
    expect(auc.extrapolatedAuc).toBeCloseTo(103.0831207, 6);
    expect(auc.tailPercent).toBeCloseTo(22.3927259, 6);
    // 半衰期加倍 → 末端外推部分加倍
    expect((run("pk-auc-extrapolated", { halfLifeH: "16" }) as { tailAuc: number }).tailAuc).toBeCloseTo(46.1662413, 5);
    expect(() => run("pk-auc-extrapolated", { lastConcentration: "0" })).toThrow("input");

    expect((run("pk-relative-bioavailability") as { relativePercent: number }).relativePercent).toBeCloseTo(80, 9);
    // 受试制剂剂量加倍而 AUC 不变 → 相对生物利用度减半
    expect((run("pk-relative-bioavailability", { doseTest: "200" }) as { relativePercent: number }).relativePercent).toBeCloseTo(40, 9);
    expect(() => run("pk-relative-bioavailability", { aucRef: "0" })).toThrow("input");
  });

  it("computes thermal de Broglie wavelength, tunneling transmission and Fermi energy", () => {
    const tw = run("thermal-wavelength") as { wavelengthM: number; wavelengthNm: number };
    expect(tw.wavelengthNm).toBeCloseTo(4.3034754, 6);
    expect(tw.wavelengthM / 4.303475439949525e-9).toBeCloseTo(1, 10);
    // 温度升到 4 倍 → 波长减半
    expect((run("thermal-wavelength", { tempK: "1200" }) as { wavelengthNm: number }).wavelengthNm).toBeCloseTo(2.1517377, 6);
    expect(() => run("thermal-wavelength", { tempK: "0" })).toThrow("input");

    expect((run("tunneling-transmission") as { transmission: number }).transmission).toBeCloseTo(0.00071355391, 11);
    // 宽度加倍 → 透射概率平方（数量级大幅下降）
    const wider = run("tunneling-transmission", { widthNm: "2" }) as { transmission: number };
    expect(wider.transmission).toBeCloseTo(0.00071355391 * 0.00071355391, 13);
    // 能量达到或超过势垒高度时 WKB 公式不适用
    expect(() => run("tunneling-transmission", { energyEv: "1" })).toThrow("input");
    expect(() => run("tunneling-transmission", { widthNm: "0" })).toThrow("input");
    // 能量为负不物理
    expect(() => run("tunneling-transmission", { energyEv: "-0.1" })).toThrow("input");

    const fe = run("fermi-energy") as { fermiEnergyEv: number; fermiTemperatureK: number };
    expect(fe.fermiEnergyEv).toBeCloseTo(7.0493578, 6);
    expect(fe.fermiTemperatureK).toBeCloseTo(81804.4, 0);
    expect(() => run("fermi-energy", { densityM3: "0" })).toThrow("input");
  });
});

describe("batch 31 biology formulas", () => {
  it("computes N50 assembly, restriction sites, sequence entropy and Hardy-Weinberg expectations", () => {
    const n50 = run("n50-contig") as { contigCount: number; totalLength: number; n50: number; largest: number };
    expect(n50).toMatchObject({ contigCount: 5, totalLength: 3200, n50: 900, largest: 1200 });
    // 单条序列 N50 等于其长度
    expect(run("n50-contig", { lengths: "1500" })).toMatchObject({ contigCount: 1, totalLength: 1500, n50: 1500, largest: 1500 });
    expect(() => run("n50-contig", { lengths: "100,abc" })).toThrow("input");
    expect(() => run("n50-contig", { lengths: "0,100" })).toThrow("input");
    expect(() => run("n50-contig", { lengths: "3.5,10" })).toThrow("input");

    const rs = run("restriction-site") as { siteCount: number; enzymesFound: string };
    expect(rs.siteCount).toBe(3);
    expect(rs.enzymesFound).toBe("EcoRI×2, BamHI×1");
    expect(run("restriction-site", { sequence: "AAAAAAAA" })).toMatchObject({ siteCount: 0, enzymesFound: "" });
    // 重叠位点也计数（EcoRI 无自重叠，用含多处位点的序列验证顺序）
    expect((run("restriction-site", { sequence: "GGATCCGAATTC" }) as { enzymesFound: string }).enzymesFound).toBe("EcoRI×1, BamHI×1");
    expect(() => run("restriction-site", { sequence: "ATGY" })).toThrow("input");

    const se = run("sequence-entropy") as { entropyBits: number; totalBases: number };
    expect(se.entropyBits).toBeCloseTo(1.9877734, 7);
    expect(se.totalBases).toBe(13);
    // 单一碱基序列熵为 0
    expect((run("sequence-entropy", { sequence: "AAAA" }) as { entropyBits: number }).entropyBits).toBe(0);

    const hw = run("hardy-weinberg") as { pFrequency: number; qFrequency: number; expectedAA: number; expectedAa: number; expectedaa: number };
    expect(hw.pFrequency).toBeCloseTo(0.6, 12);
    expect(hw.qFrequency).toBeCloseTo(0.4, 12);
    expect(hw.expectedAA).toBeCloseTo(36, 9);
    expect(hw.expectedAa).toBeCloseTo(48, 9);
    expect(hw.expectedaa).toBeCloseTo(16, 9);
    // 全杂合时 p = q = 0.5，预期 25% / 50% / 25%
    expect(run("hardy-weinberg", { countAA: "0", countAa: "100", countaa: "0" })).toMatchObject({
      pFrequency: 0.5,
      qFrequency: 0.5,
      expectedAA: 25,
      expectedAa: 50,
      expectedaa: 25,
    });
    expect(() => run("hardy-weinberg", { countAA: "0", countAa: "0", countaa: "0" })).toThrow("input");
    expect(() => run("hardy-weinberg", { countAA: "-1" })).toThrow("input");
    expect(() => run("hardy-weinberg", { countAA: "1.5" })).toThrow("input");
  });

  it("computes protein net charge and pI, and frame-aligned codon counts", () => {
    const pc = run("protein-charge") as { netCharge: number; isoelectricPoint: number; positiveResidues: number; negativeResidues: number };
    expect(pc.netCharge).toBeCloseTo(-0.14980198, 8);
    expect(pc.isoelectricPoint).toBeCloseTo(6.7520552, 6);
    expect(pc.positiveResidues).toBe(3);
    expect(pc.negativeResidues).toBe(2);
    // pH 升到 12 时净电荷为负，降到 2 时为正
    expect((run("protein-charge", { ph: "12" }) as { netCharge: number }).netCharge).toBeLessThan(-1);
    expect((run("protein-charge", { ph: "2" }) as { netCharge: number }).netCharge).toBeGreaterThan(1);
    // 纯碱性序列等电点高于 10
    expect((run("protein-charge", { sequence: "KKKK" }) as { isoelectricPoint: number }).isoelectricPoint).toBeGreaterThan(10);
    // 净电荷在等电点附近接近 0
    const piValue = pc.isoelectricPoint;
    expect(Math.abs((run("protein-charge", { ph: String(piValue) }) as { netCharge: number }).netCharge)).toBeLessThan(1e-6);
    expect(() => run("protein-charge", { sequence: "AXK" })).toThrow("input");
    expect(() => run("protein-charge", { sequence: "" })).toThrow("input");
    expect(() => run("protein-charge", { ph: "15" })).toThrow("input");

    const cf = run("codon-frame-count") as { codonMatches: number; totalCodons: number };
    expect(cf.codonMatches).toBe(2);
    expect(cf.totalCodons).toBe(13);
    // 非阅读框内匹配不计入：把 motif 跨框放置
    expect(run("codon-frame-count", { sequence: "AATGCC", codon: "ATG" })).toMatchObject({ codonMatches: 0, totalCodons: 2 });
    expect(() => run("codon-frame-count", { sequence: "ATGG" })).toThrow("input");
    expect(() => run("codon-frame-count", { codon: "AT" })).toThrow("input");
    expect(() => run("codon-frame-count", { codon: "ATGX" })).toThrow("input");
  });
});
