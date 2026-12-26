import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 32 geology formulas", () => {
  it("computes reflection/transmission, GPR depth and Mohr-Coulomb strength", () => {
    const sr = run("seismic-reflection") as {
      impedance1Mrayl: number;
      impedance2Mrayl: number;
      reflectionCoeff: number;
      transmissionCoeff: number;
    };
    expect(sr.impedance1Mrayl).toBeCloseTo(5.5, 10);
    expect(sr.impedance2Mrayl).toBeCloseTo(8.75, 10);
    expect(sr.reflectionCoeff).toBeCloseTo(0.228070175, 8);
    expect(sr.transmissionCoeff).toBeCloseTo(1.228070175, 8);
    // 上下阻抗相同 → 无反射，透射系数为 1
    expect(run("seismic-reflection", { vp2: "2500", rho2: "2.2" })).toMatchObject({ reflectionCoeff: 0, transmissionCoeff: 1 });
    expect(() => run("seismic-reflection", { vp1: "0" })).toThrow("input");

    const gpr = run("gpr-depth") as { velocityMPerNs: number; depthM: number };
    expect(gpr.velocityMPerNs).toBeCloseTo(0.0999308193, 9);
    expect(gpr.depthM).toBeCloseTo(0.9993081933, 9);
    // 相对介电常数 4 时速度减半，走时 10 ns → 0.7495 m
    expect(run("gpr-depth", { relPermittivity: "4", timeNs: "10" })).toMatchObject({ velocityMPerNs: 0.149896229 });
    expect(() => run("gpr-depth", { relPermittivity: "0.5" })).toThrow("input");
    expect(() => run("gpr-depth", { timeNs: "0" })).toThrow("input");

    const mc = run("mohr-coulomb-strength") as { shearStrengthKpa: number; frictionCoeff: number };
    expect(mc.frictionCoeff).toBeCloseTo(0.5773502692, 9);
    expect(mc.shearStrengthKpa).toBeCloseTo(77.73502692, 6);
    // 无黏聚力时强度退化为 σ·tanφ；内摩擦角 0° 时只有黏聚力
    expect((run("mohr-coulomb-strength", { cohesionKpa: "0" }) as { shearStrengthKpa: number }).shearStrengthKpa).toBeCloseTo(57.73502692, 6);
    expect((run("mohr-coulomb-strength", { frictionAngleDeg: "0" }) as { shearStrengthKpa: number }).shearStrengthKpa).toBeCloseTo(20, 10);
    expect(() => run("mohr-coulomb-strength", { frictionAngleDeg: "90" })).toThrow("input");
    expect(() => run("mohr-coulomb-strength", { cohesionKpa: "-1" })).toThrow("input");
  });

  it("computes Rankine coefficients, geothermal heat flow and isotope delta", () => {
    const ka = run("rankine-active") as { activeCoeff: number; sqrtActiveCoeff: number };
    expect(ka.activeCoeff).toBeCloseTo(1 / 3, 10);
    expect(ka.sqrtActiveCoeff).toBeCloseTo(0.5773502692, 9);
    const kp = run("rankine-passive") as { passiveCoeff: number; sqrtPassiveCoeff: number };
    expect(kp.passiveCoeff).toBeCloseTo(3, 10);
    expect(kp.sqrtPassiveCoeff).toBeCloseTo(1.7320508076, 9);
    // 摩擦角为 0 时主动与被动系数均为 1
    expect((run("rankine-active", { frictionAngleDeg: "0" }) as { activeCoeff: number }).activeCoeff).toBeCloseTo(1, 12);
    expect((run("rankine-passive", { frictionAngleDeg: "0" }) as { passiveCoeff: number }).passiveCoeff).toBeCloseTo(1, 12);
    expect(() => run("rankine-active", { frictionAngleDeg: "90" })).toThrow("input");
    expect(() => run("rankine-passive", { frictionAngleDeg: "-1" })).toThrow("input");

    const gf = run("geothermal-flux") as { heatFlowMwM2: number; heatFlowWm2: number };
    expect(gf.heatFlowMwM2).toBeCloseTo(62.5, 10);
    expect(gf.heatFlowWm2).toBeCloseTo(0.0625, 12);
    expect(() => run("geothermal-flux", { gradientCPerKm: "-1" })).toThrow("input");
    expect(() => run("geothermal-flux", { conductivityWmK: "0" })).toThrow("input");

    const iso = run("isotope-delta") as { deltaPerMil: number; fractionationFactor: number };
    expect(iso.fractionationFactor).toBeCloseTo(0.9966895668, 9);
    expect(iso.deltaPerMil).toBeCloseTo(-3.310433204, 6);
    // 样品比值等于标准时 δ 为 0
    expect(run("isotope-delta", { sampleRatio: "0.0112372" })).toMatchObject({ deltaPerMil: 0, fractionationFactor: 1 });
    expect(() => run("isotope-delta", { standardRatio: "0" })).toThrow("input");
  });
});

describe("batch 32 aerospace formulas", () => {
  it("computes orbital energy/speed, angular momentum and link budget", () => {
    const oe = run("orbital-energy") as { specificEnergyKm2S2: number; speedKmS: number };
    expect(oe.specificEnergyKm2S2).toBeCloseTo(-28.47146013, 6);
    expect(oe.speedKmS).toBeCloseTo(7.54605329, 6);
    // 半径超过 2a 时活力公式无实数解
    expect(() => run("orbital-energy", { radiusKm: "15000" })).toThrow("input");
    expect(() => run("orbital-energy", { semiMajorAxisKm: "0" })).toThrow("input");

    const am = run("orbital-angular-momentum") as {
      specificAngularMomentumKm2S: number;
      radialSpeedKmS: number;
      transverseSpeedKmS: number;
    };
    expect(am.specificAngularMomentumKm2S).toBeCloseTo(52500, 8);
    expect(am.radialSpeedKmS).toBeCloseTo(0, 12);
    expect(am.transverseSpeedKmS).toBeCloseTo(7.5, 12);
    // 航迹角 90° 时全部为径向速度，比角动量为 0
    const radial = run("orbital-angular-momentum", { flightPathAngleDeg: "90" }) as { specificAngularMomentumKm2S: number; radialSpeedKmS: number };
    expect(radial.specificAngularMomentumKm2S).toBeCloseTo(0, 10);
    expect(radial.radialSpeedKmS).toBeCloseTo(7.5, 10);
    expect(() => run("orbital-angular-momentum", { flightPathAngleDeg: "100" })).toThrow("input");

    const lb = run("link-budget") as { pathLossDb: number; receivedPowerDbm: number };
    expect(lb.pathLossDb).toBeCloseTo(168.0108082, 6);
    expect(lb.receivedPowerDbm).toBeCloseTo(-103.0108082, 6);
    // 距离加倍 → 自由空间损耗增加 20·lg2 ≈ 6.0206 dB
    const lb2 = run("link-budget", { distanceKm: "1000" }) as { pathLossDb: number };
    expect(lb2.pathLossDb - lb.pathLossDb).toBeCloseTo(6.020599913, 6);
    expect(() => run("link-budget", { frequencyGhz: "0" })).toThrow("input");
  });

  it("computes lift, stall speed and rocket mass flow", () => {
    const lift = run("aerodynamic-lift") as { liftN: number; liftKn: number };
    expect(lift.liftN).toBeCloseTo(35280, 8);
    expect(lift.liftKn).toBeCloseTo(35.28, 8);
    // 速度加倍 → 升力变为四倍
    expect((run("aerodynamic-lift", { speedMs: "120" }) as { liftN: number }).liftN).toBeCloseTo(141120, 6);
    expect(() => run("aerodynamic-lift", { wingAreaM2: "0" })).toThrow("input");

    const stall = run("stall-speed") as { stallSpeedMs: number; stallSpeedKmh: number };
    expect(stall.stallSpeedMs).toBeCloseTo(28.29386607, 6);
    expect(stall.stallSpeedKmh).toBeCloseTo(101.85791785, 6);
    // 质量变为 4 倍 → 失速速度加倍
    expect((run("stall-speed", { massKg: "4800" }) as { stallSpeedMs: number }).stallSpeedMs).toBeCloseTo(56.58773214, 6);
    expect(() => run("stall-speed", { maxLiftCoeff: "0" })).toThrow("input");

    const mf = run("rocket-mass-flow") as { massFlowKgS: number; massFlowKgPerMin: number };
    expect(mf.massFlowKgS).toBeCloseTo(33.99054043, 6);
    expect(mf.massFlowKgPerMin).toBeCloseTo(2039.432426, 5);
    expect(() => run("rocket-mass-flow", { ispS: "0" })).toThrow("input");
  });
});

describe("batch 32 mechanics formulas", () => {
  it("computes shear, bending and torsional stresses with section properties", () => {
    expect((run("shear-stress") as { shearStressMpa: number }).shearStressMpa).toBeCloseTo(125, 10);
    expect(() => run("shear-stress", { areaMm2: "0" })).toThrow("input");

    const bend = run("bending-stress") as { bendingStressMpa: number; sectionModulusMm3: number; inertiaMm4: number };
    expect(bend.bendingStressMpa).toBeCloseTo(60, 10);
    expect(bend.sectionModulusMm3).toBeCloseTo(83333.333333, 4);
    expect(bend.inertiaMm4).toBeCloseTo(4166666.666667, 3);
    // 弯矩加倍 → 应力加倍
    expect((run("bending-stress", { momentNm: "10000" }) as { bendingStressMpa: number }).bendingStressMpa).toBeCloseTo(120, 8);
    expect(() => run("bending-stress", { heightMm: "0" })).toThrow("input");

    const tors = run("torsional-stress") as { torsionalStressMpa: number; polarInertiaMm4: number };
    expect(tors.torsionalStressMpa).toBeCloseTo(39.78873577, 6);
    expect(tors.polarInertiaMm4).toBeCloseTo(251327.412287, 3);
    // 轴径加倍 → 极惯性矩 16 倍、剪应力 1/8
    const tors2 = run("torsional-stress", { diameterMm: "80" }) as { torsionalStressMpa: number; polarInertiaMm4: number };
    expect(tors2.torsionalStressMpa).toBeCloseTo(39.78873577 / 8, 6);
    expect(tors2.polarInertiaMm4 / tors.polarInertiaMm4).toBeCloseTo(16, 8);
    expect(() => run("torsional-stress", { diameterMm: "0" })).toThrow("input");
  });

  it("computes beam deflections, stiffness and thermal stress", () => {
    const cant = run("cantilever-tip") as { deflectionMm: number; stiffnessNPerMm: number };
    expect(cant.deflectionMm).toBeCloseTo(3.2, 6);
    expect(cant.stiffnessNPerMm).toBeCloseTo(312.5, 4);
    // 梁长加倍 → 挠度 8 倍、刚度 1/8
    const cant2 = run("cantilever-tip", { lengthMm: "4000" }) as { deflectionMm: number };
    expect(cant2.deflectionMm / cant.deflectionMm).toBeCloseTo(8, 8);
    expect(() => run("cantilever-tip", { inertiaMm4: "0" })).toThrow("input");
    expect(() => run("cantilever-tip", { forceN: "0" })).toThrow("input");

    const ss = run("simply-supported-point") as { deflectionMm: number; stiffnessNPerMm: number };
    expect(ss.deflectionMm).toBeCloseTo(1.6, 6);
    expect(ss.stiffnessNPerMm).toBeCloseTo(625, 4);
    // 同等条件下简支梁跨中挠度是悬臂端部的 1/20（L 相同时比较：δ_cant = 3.2 mm at L=2000；此处 L=4000 为 1.6 mm）
    expect(() => run("simply-supported-point", { forceN: "0" })).toThrow("input");

    const tc = run("thermal-constraint") as { stressMpa: number; thermalStrain: number };
    expect(tc.thermalStrain).toBeCloseTo(0.0006, 12);
    expect(tc.stressMpa).toBeCloseTo(120, 9);
    // 负温差得到压应力（负值）
    expect((run("thermal-constraint", { deltaTK: "-50" }) as { stressMpa: number }).stressMpa).toBeCloseTo(-120, 9);
    expect(() => run("thermal-constraint", { alphaPerK: "0" })).toThrow("input");
  });
});

describe("batch 32 materials formulas", () => {
  it("computes Gibbs-Thomson depression, vacancy fraction and Arrhenius diffusivity", () => {
    const gt = run("gibbs-thomson") as { depressionK: number; meltingPointK: number };
    expect(gt.depressionK).toBeCloseTo(47.61904762, 6);
    expect(gt.meltingPointK).toBeCloseTo(952.38095238, 6);
    // 半径加倍 → 降幅减半
    expect((run("gibbs-thomson", { particleRadiusNm: "20" }) as { depressionK: number }).depressionK).toBeCloseTo(23.80952381, 6);
    expect(() => run("gibbs-thomson", { particleRadiusNm: "0.01" })).toThrow("input");
    expect(() => run("gibbs-thomson", { particleRadiusNm: "0" })).toThrow("input");

    const vac = run("vacancy-fraction") as { vacancyFraction: number; vacancyPercent: number };
    expect(vac.vacancyFraction).toBeCloseTo(9.124767651e-6, 12);
    expect(vac.vacancyPercent).toBeCloseTo(0.0009124767651, 12);
    // 温度翻倍 → 空位分数平方关系 exp(−Q/2kT) = √(原值)
    const vac2 = run("vacancy-fraction", { tempK: "2000" }) as { vacancyFraction: number };
    expect(vac2.vacancyFraction).toBeCloseTo(Math.sqrt(vac.vacancyFraction), 12);
    expect(() => run("vacancy-fraction", { tempK: "0" })).toThrow("input");

    const diff = run("diffusion-arrhenius") as { diffusivityM2S: number; diffusivityUm2S: number };
    expect(diff.diffusivityM2S).toBeCloseTo(5.39467872e-12, 20);
    expect(diff.diffusivityUm2S).toBeCloseTo(5.39467872, 6);
    expect(() => run("diffusion-arrhenius", { d0M2S: "0" })).toThrow("input");
    expect(() => run("diffusion-arrhenius", { activationEnergyKjMol: "-1" })).toThrow("input");
  });

  it("computes Brinell hardness and density porosity", () => {
    const hb = run("brinell-hardness") as { brinellHb: number; hardnessMpa: number };
    expect(hb.brinellHb).toBeCloseTo(228.7671434, 5);
    expect(hb.hardnessMpa).toBeCloseTo(2243.439307, 4);
    // 压痕直径趋近压头直径时面积趋近 0，硬度增大
    expect((run("brinell-hardness", { indentationMm: "2" }) as { brinellHb: number }).brinellHb).toBeGreaterThan(hb.brinellHb);
    expect(() => run("brinell-hardness", { indentationMm: "10" })).toThrow("input");
    expect(() => run("brinell-hardness", { indentationMm: "11" })).toThrow("input");

    const por = run("theoretical-porosity") as { porosityPercent: number; relativeDensityPercent: number };
    expect(por.porosityPercent).toBeCloseTo(10, 9);
    expect(por.relativeDensityPercent).toBeCloseTo(90, 9);
    expect(run("theoretical-porosity", { bulkDensity: "8" })).toMatchObject({ porosityPercent: 0, relativeDensityPercent: 100 });
    expect(() => run("theoretical-porosity", { bulkDensity: "8.1" })).toThrow("input");
  });
});

describe("batch 32 biology formulas", () => {
  it("computes Wallace Tm, aromatic fraction and amino-acid group composition", () => {
    const tm = run("oligo-wallace-tm") as { tmC: number; gcPercent: number; length: number };
    expect(tm.tmC).toBeCloseTo(36, 10);
    expect(tm.gcPercent).toBeCloseTo(50, 10);
    expect(tm.length).toBe(12);
    // GC 含量 100% 时 Tm = 4N
    expect(run("oligo-wallace-tm", { sequence: "GCGCGCGC" })).toMatchObject({ tmC: 32, gcPercent: 100, length: 8 });
    // 小写与 RNA 的 U 也能识别
    expect(run("oligo-wallace-tm", { sequence: "atcg" })).toMatchObject({ tmC: 12, gcPercent: 50, length: 4 });
    expect(() => run("oligo-wallace-tm", { sequence: "ACGTX" })).toThrow("input");
    expect(() => run("oligo-wallace-tm", { sequence: "" })).toThrow("input");

    const ar = run("protein-aromaticity") as { aromaticPercent: number; aromaticCount: number; length: number };
    expect(ar.aromaticPercent).toBeCloseTo((3 / 9) * 100, 9);
    expect(ar.aromaticCount).toBe(3);
    expect(ar.length).toBe(9);
    expect(run("protein-aromaticity", { sequence: "AAAA" })).toMatchObject({ aromaticPercent: 0, aromaticCount: 0 });
    expect(() => run("protein-aromaticity", { sequence: "AXZ" })).toThrow("input");

    const grp = run("amino-acid-groups") as {
      acidicCount: number;
      basicCount: number;
      aromaticCount: number;
      hydrophobicCount: number;
      length: number;
      hydrophobicPercent: number;
    };
    expect(grp).toMatchObject({ acidicCount: 1, basicCount: 3, aromaticCount: 1, hydrophobicCount: 5, length: 9 });
    expect(grp.hydrophobicPercent).toBeCloseTo((5 / 9) * 100, 9);
    expect(run("amino-acid-groups", { sequence: "DEKR" })).toMatchObject({ acidicCount: 2, basicCount: 2, hydrophobicCount: 0, length: 4 });
    expect(() => run("amino-acid-groups", { sequence: "ABC" })).toThrow("input");
  });
});

describe("batch 32 pharmacology formulas", () => {
  it("computes allometric scaling, unbound concentration, trough ratio and well-stirred clearance", () => {
    const al = run("allometric-pk") as { scaledClearanceMlMin: number; scaledVolumeL: number; halfLifeRatio: number };
    expect(al.scaledClearanceMlMin).toBeCloseTo(39.07949714, 6);
    expect(al.scaledVolumeL).toBeCloseTo(14.28571429, 8);
    expect(al.halfLifeRatio).toBeCloseTo(0.7311104457, 8);
    // 体重相同 → 各结果不变
    expect(run("allometric-pk", { weight2Kg: "70" })).toMatchObject({ scaledClearanceMlMin: 100, scaledVolumeL: 50, halfLifeRatio: 1 });
    expect(() => run("allometric-pk", { weight2Kg: "0" })).toThrow("input");

    const ub = run("pk-unbound-concentration") as { unboundConcentrationMgL: number; unboundFraction: number };
    expect(ub.unboundFraction).toBeCloseTo(0.1, 12);
    expect(ub.unboundConcentrationMgL).toBeCloseTo(1, 10);
    expect(run("pk-unbound-concentration", { proteinBindingPercent: "0" })).toMatchObject({ unboundFraction: 1, unboundConcentrationMgL: 10 });
    expect(() => run("pk-unbound-concentration", { proteinBindingPercent: "100" })).toThrow("input");
    expect(() => run("pk-unbound-concentration", { proteinBindingPercent: "-1" })).toThrow("input");

    const tr = run("pk-trough-ratio") as { troughRatio: number; accumulationFactor: number };
    expect(tr.troughRatio).toBeCloseTo(0.3535533906, 9);
    expect(tr.accumulationFactor).toBeCloseTo(1.5469181607, 8);
    // 间隔等于半衰期时谷峰比 0.5、蓄积因子 2
    expect(run("pk-trough-ratio", { intervalH: "8" })).toMatchObject({ troughRatio: 0.5, accumulationFactor: 2 });
    expect(() => run("pk-trough-ratio", { halfLifeH: "0" })).toThrow("input");
    // 半衰期远大于给药间隔时谷峰比接近 1，蓄积因子显著增大
    const slow = run("pk-trough-ratio", { halfLifeH: "100000", intervalH: "1" }) as { troughRatio: number; accumulationFactor: number };
    expect(slow.troughRatio).toBeGreaterThan(0.9999);
    expect(slow.accumulationFactor).toBeGreaterThan(1e5);

    const ws = run("pk-well-stirred") as { hepaticClearanceMlMin: number; extractionRatio: number; hepaticClearanceLh: number };
    expect(ws.hepaticClearanceMlMin).toBeCloseTo(93.75, 10);
    expect(ws.extractionRatio).toBeCloseTo(0.0625, 10);
    expect(ws.hepaticClearanceLh).toBeCloseTo(5.625, 10);
    // 内在清除率为 0 → 肝清除率为 0
    expect(run("pk-well-stirred", { intrinsicClearanceMlMin: "0" })).toMatchObject({ hepaticClearanceMlMin: 0, extractionRatio: 0 });
    // 内在清除率极大时受血流限制，提取率趋近 1
    expect((run("pk-well-stirred", { intrinsicClearanceMlMin: "1e9" }) as { extractionRatio: number }).extractionRatio).toBeGreaterThan(0.9999);
    expect(() => run("pk-well-stirred", { unboundFraction: "1.2" })).toThrow("input");
    expect(() => run("pk-well-stirred", { unboundFraction: "0" })).toThrow("input");
  });
});

describe("batch 32 quantum formulas", () => {
  it("computes qubit rotation, pure state fidelity, CHSH value and zero-point energy", () => {
    const qr = run("qubit-rotation") as { excitedProbability: number; groundProbability: number; thetaRad: number };
    expect(qr.excitedProbability).toBeCloseTo(0.5, 12);
    expect(qr.groundProbability).toBeCloseTo(0.5, 12);
    expect(qr.thetaRad).toBeCloseTo(Math.PI / 2, 12);
    // θ = 180° 时完全翻转到激发态
    const flipped = run("qubit-rotation", { thetaDeg: "180" }) as { excitedProbability: number; groundProbability: number };
    expect(flipped.excitedProbability).toBeCloseTo(1, 12);
    expect(flipped.groundProbability).toBeCloseTo(0, 12);
    // 概率和恒为 1
    const qr2 = run("qubit-rotation", { thetaDeg: "37" }) as { excitedProbability: number; groundProbability: number };
    expect(qr2.excitedProbability + qr2.groundProbability).toBeCloseTo(1, 12);
    expect(() => run("qubit-rotation", { thetaDeg: "abc" })).toThrow("input");

    const qf = run("quantum-fidelity") as { fidelity: number; angleDifferenceDeg: number };
    expect(qf.fidelity).toBeCloseTo(0.9330127019, 9);
    expect(qf.angleDifferenceDeg).toBeCloseTo(30, 10);
    // 极角相同 → 保真度 1；相差 180° → 0
    expect(run("quantum-fidelity", { targetPolarAngleDeg: "30" })).toMatchObject({ fidelity: 1, angleDifferenceDeg: 0 });
    expect((run("quantum-fidelity", { targetPolarAngleDeg: "150" }) as { fidelity: number }).fidelity).toBeCloseTo(0.25, 10);
    expect(() => run("quantum-fidelity", { polarAngleDeg: "181" })).toThrow("input");
    expect(() => run("quantum-fidelity", { targetPolarAngleDeg: "-1" })).toThrow("input");

    const bell = run("bell-chsh") as {
      eAB: number;
      eABPrime: number;
      eAPrimeB: number;
      eAPrimeBPrime: number;
      sValue: number;
      sMagnitude: number;
    };
    expect(bell.eAB).toBeCloseTo(-Math.SQRT1_2, 10);
    expect(bell.eABPrime).toBeCloseTo(Math.SQRT1_2, 10);
    expect(bell.eAPrimeB).toBeCloseTo(-Math.SQRT1_2, 10);
    expect(bell.eAPrimeBPrime).toBeCloseTo(-Math.SQRT1_2, 10);
    expect(bell.sMagnitude).toBeCloseTo(2 * Math.SQRT2, 10);
    expect(bell.sValue).toBeCloseTo(-2 * Math.SQRT2, 10);
    // 全部方向相同 → 关联全为 −1，S = −2（不违反）
    const same = run("bell-chsh", { aDeg: "0", aPrimeDeg: "0", bDeg: "0", bPrimeDeg: "0" }) as { sValue: number; sMagnitude: number };
    expect(same.sValue).toBeCloseTo(-2, 12);
    expect(same.sMagnitude).toBeCloseTo(2, 12);

    const zp = run("oscillator-zero-point") as { zeroPointEv: number; zeroPointJ: number; photonEnergyEv: number };
    expect(zp.zeroPointJ).toBeCloseTo(3.313035075e-21, 30);
    expect(zp.zeroPointEv).toBeCloseTo(0.02067833848, 9);
    expect(zp.photonEnergyEv).toBeCloseTo(0.04135667697, 9);
    // 频率加倍 → 能量加倍
    expect((run("oscillator-zero-point", { frequencyThz: "20" }) as { zeroPointEv: number }).zeroPointEv).toBeCloseTo(0.04135667697, 9);
    expect(() => run("oscillator-zero-point", { frequencyThz: "0" })).toThrow("input");
  });
});

describe("batch 32 chemical and biochemistry formulas", () => {
  it("computes CSTR and PFR first-order conversion and latent heat duty", () => {
    const cstr = run("cstr-first-order") as { damkohler: number; conversionPercent: number };
    expect(cstr.damkohler).toBeCloseTo(3, 12);
    expect(cstr.conversionPercent).toBeCloseTo(75, 10);
    const pfr = run("pfr-first-order") as { damkohler: number; conversionPercent: number };
    expect(pfr.damkohler).toBeCloseTo(3, 12);
    expect(pfr.conversionPercent).toBeCloseTo(95.02129316, 6);
    // 小 Da 时两者接近，大 Da 时 PFR 转化率更高
    const lowC = run("cstr-first-order", { rateConstantPerS: "0.001", residenceTimeS: "1" }) as { conversionPercent: number };
    const lowP = run("pfr-first-order", { rateConstantPerS: "0.001", residenceTimeS: "1" }) as { conversionPercent: number };
    expect(lowC.conversionPercent).toBeLessThan(lowP.conversionPercent);
    expect(lowP.conversionPercent - lowC.conversionPercent).toBeLessThan(0.01);
    expect(() => run("cstr-first-order", { rateConstantPerS: "0" })).toThrow("input");
    expect(() => run("pfr-first-order", { residenceTimeS: "0" })).toThrow("input");

    const lh = run("latent-heat") as { dutyKw: number; dutyKjPerH: number };
    expect(lh.dutyKjPerH).toBeCloseTo(2257000, 6);
    expect(lh.dutyKw).toBeCloseTo(626.944444444, 6);
    // 质量流量为 0 时热负荷为 0
    expect(run("latent-heat", { massFlowKgH: "0" })).toMatchObject({ dutyKw: 0, dutyKjPerH: 0 });
    expect(() => run("latent-heat", { latentHeatKjKg: "0" })).toThrow("input");
    expect(() => run("latent-heat", { massFlowKgH: "-10" })).toThrow("input");
  });

  it("computes Cheng-Prusoff Ki and purification fold", () => {
    const cp = run("cheng-prusoff") as { kiUm: number; denominator: number };
    expect(cp.denominator).toBeCloseTo(1.5, 12);
    expect(cp.kiUm).toBeCloseTo(33.33333333, 6);
    // 无底物时 Ki = IC50
    expect(run("cheng-prusoff", { substrateUm: "0" })).toMatchObject({ kiUm: 50, denominator: 1 });
    expect(() => run("cheng-prusoff", { kmUm: "0" })).toThrow("input");
    expect(() => run("cheng-prusoff", { ic50Um: "0" })).toThrow("input");

    const pf = run("purification-fold") as { fold: number };
    expect(pf.fold).toBeCloseTo(20, 10);
    expect(run("purification-fold", { specificActivityFinal: "2" })).toMatchObject({ fold: 1 });
    expect(() => run("purification-fold", { specificActivityInitial: "0" })).toThrow("input");
    expect(() => run("purification-fold", { specificActivityFinal: "-1" })).toThrow("input");
  });
});
