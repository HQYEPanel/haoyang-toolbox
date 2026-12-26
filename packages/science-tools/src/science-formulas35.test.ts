import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 35 linear algebra", () => {
  it("solves linear systems, determinants, eigen and singular values", () => {
    expect(run("linear-system")).toMatchObject({ solution: "1, 3", determinant: 5, dimension: 2 });
    expect(
      run("linear-system", { matrix: "2, 1, 0; 1, 3, 1; 0, 1, 2", rhs: "1, 2, 3" })
    ).toMatchObject({ solution: "0.5, 0, 1.5", dimension: 3 });
    expect(() => run("linear-system", { matrix: "1, 2; 2, 4", rhs: "1, 2" })).toThrow("input");
    expect(() => run("linear-system", { rhs: "1, 2, 3" })).toThrow("input");
    expect(() => run("linear-system", { matrix: "1, 2, 3; 4, 5, 6" })).toThrow("input");

    const eig = run("eigen-spectrum") as { eigenvalue1: number; eigenvalue2: number; principalAngleDeg: number };
    expect(eig.eigenvalue1).toBeCloseTo(4.6180339887, 8);
    expect(eig.eigenvalue2).toBeCloseTo(2.3819660113, 8);
    expect(eig.principalAngleDeg).toBeCloseTo(31.7174744115, 7);
    expect(run("eigen-spectrum", { matrix: "3, 0; 0, 1" })).toMatchObject({ eigenvalue1: 3, eigenvalue2: 1, principalAngleDeg: 0 });
    expect(() => run("eigen-spectrum", { matrix: "1, 2; 3, 4" })).toThrow("input");
    expect(() => run("eigen-spectrum", { matrix: "1, 2, 3; 4, 5, 6; 7, 8, 9" })).toThrow("input");

    const det = run("matrix-determinant") as { determinant: number; size: number; invertible: number };
    expect(det).toMatchObject({ determinant: 8, size: 3, invertible: 1 });
    expect(run("matrix-determinant", { matrix: "1, 2; 3, 4" })).toMatchObject({ determinant: -2, size: 2, invertible: 1 });
    expect(run("matrix-determinant", { matrix: "1, 2; 2, 4" })).toMatchObject({ determinant: 0, size: 2, invertible: 0 });
    expect(run("matrix-determinant", { matrix: "5" })).toMatchObject({ determinant: 5, size: 1, invertible: 1 });
    expect(() => run("matrix-determinant", { matrix: "1, 2, 3; 4, 5, 6" })).toThrow("input");

    const svd = run("singular-values") as { singularValue1: number; singularValue2: number; determinant: number };
    expect(svd.singularValue1).toBeCloseTo(5.4649857042, 8);
    expect(svd.singularValue2).toBeCloseTo(0.3659661906, 9);
    expect(svd.determinant).toBeCloseTo(-2, 10);
    expect(run("singular-values", { matrix: "1, 0; 0, 1" })).toMatchObject({ singularValue1: 1, singularValue2: 1, determinant: 1 });
    expect(run("singular-values", { matrix: "1, 2; 2, 4" })).toMatchObject({ singularValue2: 0, determinant: 0 });
    expect(() => run("singular-values", { matrix: "1, 2, 3; 4, 5, 6; 7, 8, 9" })).toThrow("input");
  });

  it("finds polynomial roots and computes definite integrals", () => {
    expect(run("polynomial-roots")).toMatchObject({ roots: "3, 2, 1", degree: 3, realRootCount: 3 });
    expect(run("polynomial-roots", { coefficients: "1, 0, 1" })).toMatchObject({ roots: "i, -i", degree: 2, realRootCount: 0 });
    expect(run("polynomial-roots", { coefficients: "1, -2, 1" })).toMatchObject({ roots: "1, 1", degree: 2, realRootCount: 2 });
    expect(run("polynomial-roots", { coefficients: "2, -4" })).toMatchObject({ roots: "2", degree: 1, realRootCount: 1 });
    expect(() => run("polynomial-roots", { coefficients: "0, 1, 2" })).toThrow("input");
    expect(() => run("polynomial-roots", { coefficients: "1, 0, 0, 0, 0, 0, 0, 0" })).toThrow("input");
    expect(() => run("polynomial-roots", { coefficients: "abc" })).toThrow("input");

    const pi = run("polynomial-integral") as { integral: number; antiderivative: string };
    expect(pi.integral).toBeCloseTo(4.3333333333, 9);
    expect(pi.antiderivative).toBe("0.333333, 1, 3, 0");
    const p2 = run("polynomial-integral", { coefficients: "2, 0", lower: "1", upper: "3" }) as { integral: number; antiderivative: string };
    expect(p2.integral).toBeCloseTo(8, 10);
    expect(p2.antiderivative).toBe("1, 0, 0");
    expect(() => run("polynomial-integral", { coefficients: "3" })).toThrow("input");
  });
});

describe("batch 35 statistics and distributions", () => {
  it("computes quantiles, correlations and t tests", () => {
    const q = run("sample-quantiles") as { quantile: number; median: number; q1: number; q3: number; iqr: number };
    expect(q.median).toBeCloseTo(5.5, 10);
    expect(q.q1).toBeCloseTo(3.25, 10);
    expect(q.q3).toBeCloseTo(7.75, 10);
    expect(q.iqr).toBeCloseTo(4.5, 10);
    expect(run("sample-quantiles", { probability: "1" })).toMatchObject({ quantile: 10, median: 5.5 });
    expect(run("sample-quantiles", { probability: "0" })).toMatchObject({ quantile: 1 });
    expect(() => run("sample-quantiles", { probability: "1.2" })).toThrow("input");

    const pr = run("pearson-correlation") as { r: number; rSquared: number; n: number; slope: number; intercept: number };
    expect(pr.r).toBeCloseTo(0.7745966692, 9);
    expect(pr.rSquared).toBeCloseTo(0.6, 10);
    expect(pr.n).toBe(5);
    expect(pr.slope).toBeCloseTo(0.6, 10);
    expect(pr.intercept).toBeCloseTo(2.2, 10);
    expect(() => run("pearson-correlation", { y: "1, 1, 1, 1, 1" })).toThrow("input");
    expect(() => run("pearson-correlation", { y: "1, 2" })).toThrow("input");

    const sp = run("spearman-correlation") as { rho: number; rhoSquared: number; n: number };
    expect(sp.rho).toBeCloseTo(0.8207826817, 9);
    expect(sp.n).toBe(5);
    expect(run("spearman-correlation", { x: "1, 2, 3", y: "3, 2, 1" })).toMatchObject({ rho: -1, n: 3 });
    expect(run("spearman-correlation", { x: "1, 2, 3", y: "10, 20, 30" })).toMatchObject({ rho: 1 });

    const ts = run("one-sample-t") as { tStatistic: number; df: number; pValue: number; mean: number; sampleSd: number };
    expect(ts.tStatistic).toBeCloseTo(0.8164965809, 9);
    expect(ts.df).toBe(4);
    expect(ts.pValue).toBeCloseTo(0.4600507528, 7);
    expect(ts.mean).toBeCloseTo(10.1, 10);
    expect(ts.sampleSd).toBeCloseTo(0.2738612788, 9);
    expect(run("one-sample-t", { mu0: "10.1" })).toMatchObject({ tStatistic: 0, pValue: 1 });
    expect(() => run("one-sample-t", { data: "1" })).toThrow("input");
    expect(() => run("one-sample-t", { data: "2, 2, 2" })).toThrow("input");

    const mc = run("mean-confidence") as { mean: number; marginOfError: number; lower: number; upper: number; tCritical: number; df: number };
    expect(mc.mean).toBeCloseTo(10.1, 10);
    expect(mc.marginOfError).toBeCloseTo(0.3400436903, 8);
    expect(mc.lower).toBeCloseTo(9.7599563097, 8);
    expect(mc.upper).toBeCloseTo(10.4400436903, 8);
    expect(mc.tCritical).toBeCloseTo(2.7764451052, 7);
    expect(mc.df).toBe(4);
    expect((run("mean-confidence", { confidencePercent: "99" }) as { tCritical: number }).tCritical).toBeCloseTo(4.6040948714, 6);
    expect(() => run("mean-confidence", { confidencePercent: "100" })).toThrow("input");
    expect(() => run("mean-confidence", { confidencePercent: "0" })).toThrow("input");
  });

  it("computes histograms, smoothing, integration, differentiation, fitting and autocorrelation", () => {
    expect(run("histogram")).toMatchObject({ binWidth: 1.2, counts: "3, 3, 1, 1, 2", modeCount: 3, n: 10 });
    expect(run("histogram", { bins: "1" })).toMatchObject({ binWidth: 6, counts: "10", modeCount: 10 });
    expect(run("histogram", { data: "5, 5, 5", bins: "3" })).toMatchObject({ binWidth: 0, counts: "3, 0, 0", modeCount: 3 });
    expect(() => run("histogram", { bins: "0" })).toThrow("input");
    expect(() => run("histogram", { bins: "51" })).toThrow("input");

    expect(run("moving-average")).toMatchObject({ smoothed: "2, 3, 4, 5, 6, 7", first: 2, last: 7, points: 6 });
    expect(run("moving-average", { window: "1" })).toMatchObject({ smoothed: "1, 2, 3, 4, 5, 6, 7, 8", points: 8 });
    expect(() => run("moving-average", { window: "9" })).toThrow("input");
    expect(() => run("moving-average", { window: "2.5" })).toThrow("input");

    const ti = run("trapezoid-integral") as { integral: number; meanValue: number; intervals: number };
    expect(ti).toMatchObject({ integral: 22, meanValue: 5.5, intervals: 4 });
    expect(() => run("trapezoid-integral", { x: "0, 2, 1, 3, 4" })).toThrow("input");
    expect(() => run("trapezoid-integral", { y: "0, 1" })).toThrow("input");

    expect(run("numeric-derivative")).toMatchObject({ derivatives: "1, 2, 4, 6, 7", maxDerivative: 7, meanDerivative: 4 });
    expect(run("numeric-derivative", { y: "1, 2, 3, 4, 5" })).toMatchObject({ derivatives: "1, 1, 1, 1, 1", maxDerivative: 1, meanDerivative: 1 });

    expect(run("polynomial-fit")).toMatchObject({ coefficients: "2, 1", rSquared: 1, rmse: 0 });
    const quad = run("polynomial-fit", { x: "-2, -1, 0, 1, 2", y: "4, 1, 0, 1, 4", degree: "2" }) as { rSquared: number; rmse: number };
    expect(quad.rSquared).toBeCloseTo(1, 10);
    expect(quad.rmse).toBeCloseTo(0, 8);
    expect(() => run("polynomial-fit", { degree: "0" })).toThrow("input");
    expect(() => run("polynomial-fit", { x: "0, 1", y: "1, 2", degree: "2" })).toThrow("input");

    const ac = run("autocorrelation") as { autocorrelation: number; pairs: number; lag: number };
    expect(ac.autocorrelation).toBeCloseTo(0.3345679012, 9);
    expect(ac.pairs).toBe(9);
    expect(ac.lag).toBe(1);
    expect(() => run("autocorrelation", { lag: "10" })).toThrow("input");
    expect(() => run("autocorrelation", { lag: "0" })).toThrow("input");
    expect(() => run("autocorrelation", { data: "1, 1, 1, 1" })).toThrow("input");
  });

  it("computes exponential CDF, normal quantile and Bayesian update", () => {
    const ec = run("exponential-cdf") as { cdf: number; survival: number; mean: number };
    expect(ec.cdf).toBeCloseTo(0.6321205588, 9);
    expect(ec.survival).toBeCloseTo(0.3678794412, 9);
    expect(ec.mean).toBeCloseTo(2, 10);
    expect(run("exponential-cdf", { x: "0" })).toMatchObject({ cdf: 0, survival: 1 });
    expect(() => run("exponential-cdf", { rate: "0" })).toThrow("input");
    expect(() => run("exponential-cdf", { x: "-1" })).toThrow("input");

    const nq = run("normal-quantile") as { quantile: number; zScore: number };
    expect(nq.zScore).toBeCloseTo(1.9599639472, 7);
    expect(nq.quantile).toBeCloseTo(1.9599639472, 7);
    expect(run("normal-quantile", { probability: "0.5" })).toMatchObject({ zScore: 0, quantile: 0 });
    const nq2 = run("normal-quantile", { probability: "0.975", mean: "10", sd: "2" }) as { quantile: number; zScore: number };
    expect(nq2.quantile).toBeCloseTo(10 + 2 * nq.zScore, 9);
    expect(() => run("normal-quantile", { probability: "0" })).toThrow("input");
    expect(() => run("normal-quantile", { probability: "1" })).toThrow("input");
    expect(() => run("normal-quantile", { sd: "0" })).toThrow("input");

    const bb = run("bayesian-binary") as { posteriorPositive: number; posteriorNegative: number; positiveRate: number };
    expect(bb.posteriorPositive).toBeCloseTo(0.1610169492, 9);
    expect(bb.posteriorNegative).toBeCloseTo(0.0005313496, 9);
    expect(bb.positiveRate).toBeCloseTo(0.059, 10);
    expect(run("bayesian-binary", { prior: "0" })).toMatchObject({ posteriorPositive: 0, posteriorNegative: 0 });
    expect(() => run("bayesian-binary", { prior: "0", specificity: "1" })).toThrow("input");
    expect(() => run("bayesian-binary", { sensitivity: "1.2" })).toThrow("input");
    expect(() => run("bayesian-binary", { specificity: "-0.1" })).toThrow("input");
  });
});

describe("batch 35 biology, materials and mechanics", () => {
  it("aligns sequences, computes Bragg angle, diffusion profile and stress-strain", () => {
    expect(run("sequence-alignment")).toMatchObject({
      alignmentA: "G-ATTACA",
      alignmentB: "GCA-TGCU",
      score: 0,
      identityPercent: 50,
    });
    expect(run("sequence-alignment", { seqA: "acgt", seqB: "ACGT" })).toMatchObject({
      alignmentA: "ACGT",
      alignmentB: "ACGT",
      score: 4,
      identityPercent: 100,
    });
    expect(run("sequence-alignment", { seqA: "AC", seqB: "GT" })).toMatchObject({ score: -2 });
    expect(() => run("sequence-alignment", { seqA: "AC1" })).toThrow("input");
    expect(() => run("sequence-alignment", { seqA: "" })).toThrow("input");

    const br = run("bragg-angle") as { braggAngleDeg: number; twoThetaDeg: number; sinTheta: number };
    expect(br.braggAngleDeg).toBeCloseTo(15.852155587, 7);
    expect(br.twoThetaDeg).toBeCloseTo(31.704311174, 7);
    expect(br.sinTheta).toBeCloseTo(0.2731560284, 9);
    expect(() => run("bragg-angle", { order: "5" })).toThrow("input");
    expect(() => run("bragg-angle", { order: "0" })).toThrow("input");
    expect(() => run("bragg-angle", { order: "1.5" })).toThrow("input");

    const df = run("diffusion-profile") as { concentration: number; erfArgument: number; characteristicDepthUm: number };
    expect(df.erfArgument).toBeCloseTo(0.0833333333, 9);
    expect(df.characteristicDepthUm).toBeCloseTo(120, 9);
    expect(df.concentration).toBeCloseTo(0.9061855, 6);
    expect((run("diffusion-profile", { depthUm: "0" }) as { concentration: number }).concentration).toBe(1);
    expect(() => run("diffusion-profile", { diffusivityM2S: "0" })).toThrow("input");
    expect(() => run("diffusion-profile", { timeH: "0" })).toThrow("input");
    expect(() => run("diffusion-profile", { depthUm: "-1" })).toThrow("input");

    expect(run("stress-strain")).toMatchObject({ stressMpa: 265, plasticStrainPercent: 0.075, isPlastic: 1 });
    expect(run("stress-strain", { totalStrainPercent: "0.1" })).toMatchObject({ stressMpa: 200, plasticStrainPercent: 0, isPlastic: 0 });
    expect(run("stress-strain", { totalStrainPercent: "0" })).toMatchObject({ stressMpa: 0, isPlastic: 0 });
    expect(() => run("stress-strain", { youngModulusGpa: "0" })).toThrow("input");
    expect(() => run("stress-strain", { tangentModulusGpa: "-1" })).toThrow("input");
  });

  it("computes circular/polar inertia and screw lead speed", () => {
    const ci = run("circular-inertia") as { inertiaMm4: number; gyrationRadiusMm: number; areaMm2: number };
    expect(ci.inertiaMm4).toBeCloseTo(306796.1575771, 6);
    expect(ci.gyrationRadiusMm).toBe(12.5);
    expect(ci.areaMm2).toBeCloseTo(1963.4954085, 6);
    expect(() => run("circular-inertia", { diameterMm: "0" })).toThrow("input");

    const pol = run("polar-inertia") as { polarInertiaMm4: number; torsionalModulusMm3: number };
    expect(pol.polarInertiaMm4).toBeCloseTo(613592.3151543, 6);
    expect(pol.torsionalModulusMm3).toBeCloseTo(24543.6926062, 6);
    expect(() => run("polar-inertia", { diameterMm: "-5" })).toThrow("input");

    expect(run("screw-lead-speed")).toMatchObject({ speedMmS: 25, speedMPerMin: 1.5 });
    expect(run("screw-lead-speed", { rpm: "0" })).toMatchObject({ speedMmS: 0, speedMPerMin: 0 });
    expect(() => run("screw-lead-speed", { leadMm: "0" })).toThrow("input");
    expect(() => run("screw-lead-speed", { rpm: "-1" })).toThrow("input");
  });
});

describe("batch 35 agronomy, pharmacology, microbiology, crypto extras", () => {
  it("computes psychrometric constant, PK times and infusion stop", () => {
    expect((run("psychrometric-constant") as { gammaKpaPerC: number }).gammaKpaPerC).toBeCloseTo(0.067381125, 10);
    expect((run("psychrometric-constant", { pressureKpa: "80" }) as { gammaKpaPerC: number }).gammaKpaPerC).toBeCloseTo(0.0532, 10);
    expect(() => run("psychrometric-constant", { pressureKpa: "0" })).toThrow("input");

    const st = run("pk-steady-state-time") as { timeToFractionH: number; halfLives: number; eliminationRatePerH: number };
    expect(st.timeToFractionH).toBeCloseTo(34.5754247591, 8);
    expect(st.halfLives).toBeCloseTo(4.3219280949, 8);
    expect(st.eliminationRatePerH).toBeCloseTo(0.0866433976, 9);
    expect(() => run("pk-steady-state-time", { fractionOfSteadyState: "1" })).toThrow("input");
    expect(() => run("pk-steady-state-time", { fractionOfSteadyState: "0" })).toThrow("input");
    expect(() => run("pk-steady-state-time", { halfLifeH: "0" })).toThrow("input");

    const stop = run("pk-infusion-stop") as { concentrationMgL: number; remainingPercent: number };
    expect(stop.concentrationMgL).toBeCloseTo(14.1421356237, 8);
    expect(stop.remainingPercent).toBeCloseTo(70.7106781187, 8);
    expect(run("pk-infusion-stop", { stopTimeH: "0" })).toMatchObject({ concentrationMgL: 20, remainingPercent: 100 });
    expect(() => run("pk-infusion-stop", { steadyStateConcMgL: "0" })).toThrow("input");
    expect(() => run("pk-infusion-stop", { stopTimeH: "-1" })).toThrow("input");
  });

  it("computes inoculum balance, sampling detection, byte encoding and letter frequency", () => {
    expect(run("inoculum-balance")).toMatchObject({ inoculumVolumeMl: 0.1, dilutionFactor: 1000 });
    expect(run("inoculum-balance", { targetConc: "1e9" })).toMatchObject({ inoculumVolumeMl: 100, dilutionFactor: 1 });
    expect(() => run("inoculum-balance", { targetConc: "2e9" })).toThrow("input");
    expect(() => run("inoculum-balance", { stockConc: "0" })).toThrow("input");

    const sd = run("sampling-detection") as { atLeastOneProbability: number; noneProbability: number; expectedDetections: number };
    expect(sd.atLeastOneProbability).toBeCloseTo(0.095617925, 9);
    expect(sd.noneProbability).toBeCloseTo(0.904382075, 9);
    expect(sd.expectedDetections).toBeCloseTo(0.1, 10);
    expect(run("sampling-detection", { detectionProbability: "1" })).toMatchObject({ atLeastOneProbability: 1, noneProbability: 0 });
    expect(run("sampling-detection", { detectionProbability: "0" })).toMatchObject({ atLeastOneProbability: 0, noneProbability: 1 });
    expect(() => run("sampling-detection", { detectionProbability: "1.1" })).toThrow("input");
    expect(() => run("sampling-detection", { sampleCount: "0" })).toThrow("input");
    expect(() => run("sampling-detection", { sampleCount: "1.5" })).toThrow("input");

    expect(run("byte-encoding")).toMatchObject({
      hex: "48656c6c6f2c20e4b896e7958c",
      base64: "SGVsbG8sIOS4lueVjA==",
      byteLength: 13,
    });
    expect(run("byte-encoding", { text: "A" })).toMatchObject({ hex: "41", base64: "QQ==", byteLength: 1 });
    expect(run("byte-encoding", { text: "AB" })).toMatchObject({ base64: "QUI=" });
    expect(run("byte-encoding", { text: "ABC" })).toMatchObject({ base64: "QUJD" });
    expect(run("byte-encoding", { text: "😀" })).toMatchObject({ hex: "f09f9880", base64: "8J+YgA==", byteLength: 4 });
    expect(() => run("byte-encoding", { text: "" })).toThrow("input");

    const lf = run("letter-frequency") as { topLetter: string; topCount: number; totalLetters: number; letterEntropy: number };
    expect(lf.topLetter).toBe("O");
    expect(lf.topCount).toBe(4);
    expect(lf.totalLetters).toBe(35);
    expect(lf.letterEntropy).toBeCloseTo(4.5362862312, 8);
    expect(run("letter-frequency", { text: "bbb a" })).toMatchObject({ topLetter: "B", topCount: 3, totalLetters: 4 });
    expect(() => run("letter-frequency", { text: "123" })).toThrow("input");
  });
});
