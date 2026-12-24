import { describe, expect, it } from "vitest";
import {
  ORBITAL_BODIES,
  beamDeflection,
  braggAngle,
  braggSpacing,
  darcyFrictionFactor,
  dilutionPlan,
  erf,
  erfc,
  exponentialBiomass,
  flowRegime,
  growthFromTwoPoints,
  hohmannTransfer,
  isaTroposphere,
  nernstPotential,
  normalCdf,
  normalInterval,
  normalPdf,
  normalQuantile,
  pipeFlow,
  rectangularInertia,
  soluteMass,
  standardNormalQuantile,
  beerAbsorbance,
  beerConcentration,
} from "./index";

describe("solution dilution and solute mass", () => {
  it("computes stock and diluent volumes with fold", () => {
    const plan = dilutionPlan(10, 1, 100);
    expect(plan.stockVolume).toBeCloseTo(10, 10);
    expect(plan.diluentVolume).toBeCloseTo(90, 10);
    expect(plan.fold).toBe(10);
    const noDilution = dilutionPlan(10, 10, 50);
    expect(noDilution).toMatchObject({ stockVolume: 50, diluentVolume: 0, fold: 1 });
    expect(() => dilutionPlan(1, 2, 10)).toThrow("concentration");
    expect(() => dilutionPlan(0, 1, 10)).toThrow("input");
    expect(() => dilutionPlan(1, 1, 0)).toThrow("input");
    expect(() => dilutionPlan(1, 1, Number.NaN)).toThrow("input");
    // 溢出时抛错而不是返回 Infinity
    expect(() => dilutionPlan(1e300, 1e-300, 1)).toThrow("input");
  });

  it("computes solute mass m = cV·M in grams and milligrams", () => {
    const mass = soluteMass(0.5, 0.25, 58.44);
    expect(mass.grams).toBeCloseTo(7.305, 10);
    expect(mass.mg).toBeCloseTo(7305, 8);
    expect(soluteMass(0, 1, 180)).toEqual({ grams: 0, mg: 0 });
    expect(() => soluteMass(1, 1, 0)).toThrow("input");
    expect(() => soluteMass(-1, 1, 10)).toThrow("input");
  });
});

describe("Beer-Lambert spectroscopy", () => {
  it("converts between absorbance, transmittance, concentration and path length", () => {
    const res = beerAbsorbance(15000, 0.0001, 1);
    expect(res.absorbance).toBeCloseTo(1.5, 10);
    expect(res.transmittance).toBeCloseTo(Math.pow(10, -1.5), 12);
    expect(beerConcentration(1.5, 15000, 1)).toBeCloseTo(0.0001, 12);
    expect(beerConcentration(0, 15000, 1)).toBe(0);
    expect(() => beerAbsorbance(0, 1, 1)).toThrow("input");
    expect(() => beerAbsorbance(1, -1, 1)).toThrow("input");
    expect(() => beerAbsorbance(1, 1, 0)).toThrow("input");
    expect(() => beerAbsorbance(1e308, 1e308, 1)).toThrow("input");
    expect(() => beerConcentration(1e308, 1e-6, 1)).toThrow("input");
    expect(() => beerConcentration(-0.1, 1, 1)).toThrow("input");
    expect(() => beerConcentration(1, 1, 0)).toThrow("input");
  });
});

describe("Nernst equation", () => {
  it("computes electrode potential and temperature-dependent slope", () => {
    const neutral = nernstPotential(0.34, 2, 1, 25);
    expect(neutral.potential).toBeCloseTo(0.34, 12);
    expect(neutral.temperatureK).toBe(298.15);
    // 25 ℃ 时 n=1 的斜率约 59.16 mV/decade，n=2 减半
    expect(neutral.slopePerDecade).toBeCloseTo(0.02958, 4);
    expect(nernstPotential(0, 1, 1, 25).slopePerDecade).toBeCloseTo(0.05916, 4);
    const dilute = nernstPotential(0, 2, 1e-4, 25);
    expect(dilute.potential).toBeCloseTo(0.11832, 4);
    // 温度升高，斜率变大
    expect(nernstPotential(0, 1, 10, 50).slopePerDecade).toBeGreaterThan(neutral.slopePerDecade * 2);
    expect(() => nernstPotential(0, 0, 1, 25)).toThrow("input");
    expect(() => nernstPotential(0, 1.5, 1, 25)).toThrow("input");
    expect(() => nernstPotential(0, 1, 0, 25)).toThrow("input");
    expect(() => nernstPotential(0, 1, 1, -300)).toThrow("input");
  });
});

describe("Bragg diffraction", () => {
  it("computes diffraction angle, max order and plane spacing", () => {
    const cuKa = 1.5406;
    const silicon111 = braggAngle(1, cuKa, 3.1356);
    expect(silicon111.twoThetaDeg).toBeCloseTo(28.44, 1);
    expect(silicon111.thetaDeg).toBeCloseTo(silicon111.twoThetaDeg / 2, 12);
    expect(silicon111.maxOrder).toBe(4);
    expect(braggAngle(4, cuKa, 3.1356).twoThetaDeg).toBeCloseTo(158.9, 0);
    expect(braggSpacing(1, cuKa, silicon111.thetaDeg)).toBeCloseTo(3.1356, 6);
    expect(() => braggAngle(5, cuKa, 3.1356)).toThrow("norange");
    // nλ = 2d（掠射极限 θ = 90°）时浮点舍入不应误判为无解
    const grazing = braggAngle(3, 0.1, 0.15);
    expect(grazing.thetaDeg).toBe(90);
    expect(grazing.twoThetaDeg).toBe(180);
    expect(grazing.maxOrder).toBe(3);
    expect(() => braggAngle(0, cuKa, 3.1)).toThrow("input");
    expect(() => braggSpacing(1, cuKa, 90)).toThrow("input");
    expect(() => braggSpacing(1, cuKa, 0)).toThrow("input");
  });
});

describe("ISA troposphere", () => {
  it("returns sea-level and tropopause standard values", () => {
    const sea = isaTroposphere(0);
    expect(sea.temperatureK).toBeCloseTo(288.15, 10);
    expect(sea.temperatureC).toBeCloseTo(15, 10);
    expect(sea.pressurePa).toBeCloseTo(101325, 6);
    expect(sea.densityKgM3).toBeCloseTo(1.225, 3);
    expect(sea.soundSpeedMS).toBeCloseTo(340.29, 1);
    expect(sea.pressureRatio).toBe(1);
    const top = isaTroposphere(11000);
    expect(top.temperatureK).toBeCloseTo(216.65, 10);
    expect(top.temperatureC).toBeCloseTo(-56.5, 10);
    expect(top.pressurePa).toBeCloseTo(22632, 0);
    expect(top.soundSpeedMS).toBeCloseTo(295.07, 1);
    expect(isaTroposphere(5000).pressurePa).toBeCloseTo(54019, -1);
    expect(() => isaTroposphere(-1)).toThrow("range");
    expect(() => isaTroposphere(11001)).toThrow("range");
    expect(() => isaTroposphere(Number.NaN)).toThrow("range");
  });
});

describe("Hohmann transfer", () => {
  it("computes two impulses and transfer time for a 7000 km to GEO orbit", () => {
    expect(ORBITAL_BODIES.map((b) => b.key)).toEqual(["earth", "moon", "mars", "sun"]);
    const earthMu = ORBITAL_BODIES[0]!.mu;
    const res = hohmannTransfer(earthMu, 7000, 42164);
    expect(res.semiMajorAxis).toBe(24582);
    expect(res.dv1).toBeCloseTo(2.336, 2);
    expect(res.dv2).toBeCloseTo(1.434, 2);
    expect(res.totalDv).toBeCloseTo(res.dv1 + res.dv2, 12);
    expect(res.transferTimeS / 3600).toBeCloseTo(5.32, 1);
    // 反向（高轨到低轨）对称
    const back = hohmannTransfer(earthMu, 42164, 7000);
    expect(back.dv1).toBeCloseTo(res.dv2, 10);
    expect(back.dv2).toBeCloseTo(res.dv1, 10);
    // 同轨道不加脉冲
    const same = hohmannTransfer(earthMu, 7000, 7000);
    expect(same.totalDv).toBeCloseTo(0, 10);
    expect(() => hohmannTransfer(0, 7000, 8000)).toThrow("input");
    expect(() => hohmannTransfer(earthMu, 0, 8000)).toThrow("input");
    expect(() => hohmannTransfer(1e308, 1e-308, 1)).toThrow("input");
  });
});

describe("circular pipe flow", () => {
  it("computes Reynolds number, friction factor and pressure drop", () => {
    expect(flowRegime(1000)).toBe("laminar");
    expect(flowRegime(3000)).toBe("transitional");
    expect(flowRegime(5000)).toBe("turbulent");
    expect(darcyFrictionFactor(1000)).toBeCloseTo(0.064, 12);
    expect(darcyFrictionFactor(100000, 0.001)).toBeCloseTo(0.0223, 3);
    expect(() => darcyFrictionFactor(0)).toThrow("input");
    expect(() => darcyFrictionFactor(1000, -0.1)).toThrow("input");
    expect(() =>
      pipeFlow({ diameterM: 0.05, flowM3PerS: 10 / 3600, densityKgM3: 1000, viscosityPaS: 0.001, lengthM: 1e308, roughnessM: 0.000045 }),
    ).toThrow("input");

    const water = pipeFlow({
      diameterM: 0.05,
      flowM3PerS: 10 / 3600,
      densityKgM3: 1000,
      viscosityPaS: 0.001,
      lengthM: 100,
      roughnessM: 0.000045,
    });
    expect(water.areaM2).toBeCloseTo(0.0019635, 6);
    expect(water.velocityMS).toBeCloseTo(1.4147, 3);
    expect(water.reynolds).toBeCloseTo(70736, -1);
    expect(water.regime).toBe("turbulent");
    expect(water.frictionFactor).toBeCloseTo(0.02284, 4);
    expect(water.pressureDropPa).toBeCloseTo(45714, -2);
    expect(water.headLossM).toBeCloseTo(4.66, 2);

    const slow = pipeFlow({
      diameterM: 0.01,
      flowM3PerS: 1 / 3600 / 1000,
      densityKgM3: 1000,
      viscosityPaS: 0.001,
      lengthM: 10,
      roughnessM: 0,
    });
    expect(slow.regime).toBe("laminar");
    expect(slow.frictionFactor).toBeCloseTo(64 / slow.reynolds, 10);
    expect(() =>
      pipeFlow({ diameterM: 0, flowM3PerS: 1, densityKgM3: 1, viscosityPaS: 1, lengthM: 1, roughnessM: 0 }),
    ).toThrow("input");
  });
});

describe("beam deflection and bending stress", () => {
  it("computes cantilever and simply supported beam results", () => {
    expect(rectangularInertia(0.02, 0.04)).toBeCloseTo(1.0666667e-7, 13);
    expect(() => rectangularInertia(0, 1)).toThrow("input");
    const cant = beamDeflection({ support: "cantilever", elasticModulusGpa: 210, widthMm: 20, heightMm: 40, lengthM: 1, loadN: 100 });
    expect(cant.inertiaMm4).toBeCloseTo(106666.67, 1);
    expect(cant.inertiaCm4).toBeCloseTo(10.6667, 3);
    expect(cant.deflectionMm).toBeCloseTo(1.4881, 3);
    expect(cant.maxMomentNm).toBe(100);
    expect(cant.maxStressMpa).toBeCloseTo(18.75, 6);
    const simple = beamDeflection({ support: "simply", elasticModulusGpa: 210, widthMm: 20, heightMm: 40, lengthM: 1, loadN: 100 });
    expect(simple.deflectionMm).toBeCloseTo(cant.deflectionMm / 16, 8);
    expect(simple.maxMomentNm).toBe(25);
    expect(simple.maxStressMpa).toBeCloseTo(4.6875, 6);
    expect(() =>
      beamDeflection({ support: "simply", elasticModulusGpa: 0, widthMm: 20, heightMm: 40, lengthM: 1, loadN: 100 }),
    ).toThrow("input");
  });
});

describe("normal distribution", () => {
  it("computes erf, pdf, cdf and intervals", () => {
    expect(erfc(0)).toBe(1);
    expect(erfc(1)).toBeCloseTo(0.1572992, 6);
    expect(erf(0.5)).toBeCloseTo(0.52049988, 7);
    expect(erfc(Number.POSITIVE_INFINITY)).toBe(0);
    expect(Number.isNaN(erfc(Number.NaN))).toBe(true);
    expect(erf(1)).toBeCloseTo(0.8427008, 6);
    expect(erfc(-1)).toBeCloseTo(1.8427008, 6);
    expect(normalCdf(0)).toBeCloseTo(0.5, 12);
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021, 6);
    expect(normalCdf(-1.96)).toBeCloseTo(0.0249979, 6);
    expect(normalCdf(6)).toBeGreaterThan(0.999999999);
    expect(normalCdf(6) + normalCdf(-6)).toBeCloseTo(1, 7);
    expect(normalPdf(0)).toBeCloseTo(0.39894228, 7);
    expect(normalInterval(-1, 1)).toBeCloseTo(0.68268949, 6);
    expect(normalInterval(10, 12, 10, 2)).toBeCloseTo(0.3413447, 5);
    expect(normalCdf(85, 70, 10)).toBeCloseTo(0.9331928, 5);
    expect(() => normalCdf(0, 0, 0)).toThrow("input");
    expect(() => normalPdf(Number.NaN)).toThrow("input");
    expect(() => normalInterval(2, 1)).toThrow("input");
  });

  it("inverts the standard normal cdf", () => {
    expect(standardNormalQuantile(0.975)).toBeCloseTo(1.9599639845, 7);
    expect(standardNormalQuantile(0.5)).toBeCloseTo(0, 7);
    expect(standardNormalQuantile(0.025)).toBeCloseTo(-1.9599639845, 7);
    expect(standardNormalQuantile(0.999)).toBeCloseTo(3.090232306, 5);
    expect(standardNormalQuantile(0.001)).toBeCloseTo(-3.090232306, 5);
    expect(normalQuantile(0.975, 100, 15)).toBeCloseTo(129.39946, 3);
    expect(() => standardNormalQuantile(0)).toThrow("prob");
    expect(() => standardNormalQuantile(1)).toThrow("prob");
    expect(() => normalQuantile(0.5, 0, -1)).toThrow("input");
  });
});

describe("microbial growth", () => {
  it("computes specific growth rate, doubling time and generations", () => {
    const g = growthFromTwoPoints(1e6, 1.6e7, 8);
    expect(g.generations).toBeCloseTo(4, 10);
    expect(g.specificRate).toBeCloseTo(0.34657359, 7);
    expect(g.doublingTimeH).toBeCloseTo(2, 10);
    expect(exponentialBiomass(1e6, Math.LN2 / 2, 6)).toBeCloseTo(8e6, 5);
    expect(exponentialBiomass(100, 0, 10)).toBe(100);
    expect(() => growthFromTwoPoints(1e6, 1e6, 2)).toThrow("noGrowth");
    expect(() => growthFromTwoPoints(1e6, 1e5, 2)).toThrow("noGrowth");
    expect(() => growthFromTwoPoints(0, 1, 2)).toThrow("input");
    expect(() => growthFromTwoPoints(1, 2, 0)).toThrow("input");
    expect(() => exponentialBiomass(1e300, 1000, 100)).toThrow("toolarge");
    expect(() => exponentialBiomass(1, 1, -1)).toThrow("input");
  });
});
