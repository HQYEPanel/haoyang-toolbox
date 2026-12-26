import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 36 geoscience formulas", () => {
  it("computes hydrostatic pore pressure, transmissivity and Theis drawdown", () => {
    const hp = run("hydrostatic-pore-pressure") as { pressureKpa: number; pressureMpa: number; gradientKpaPerM: number };
    expect(hp.pressureKpa).toBeCloseTo(10051.81625, 6);
    expect(hp.pressureMpa).toBeCloseTo(10.05181625, 8);
    expect(hp.gradientKpaPerM).toBeCloseTo(10.05181625, 8);
    expect(run("hydrostatic-pore-pressure", { depthM: "0" })).toMatchObject({ pressureKpa: 0, pressureMpa: 0 });
    expect(() => run("hydrostatic-pore-pressure", { depthM: "-1" })).toThrow("input");
    expect(() => run("hydrostatic-pore-pressure", { fluidDensityKgM3: "0" })).toThrow("input");

    const tr = run("hydraulic-transmissivity") as { transmissivityM2S: number; transmissivityM2Day: number };
    expect(tr.transmissivityM2S).toBeCloseTo(0.002, 10);
    expect(tr.transmissivityM2Day).toBeCloseTo(172.8, 8);
    expect(run("hydraulic-transmissivity", { hydraulicConductivityMPerS: "1e-3", thicknessM: "10" })).toMatchObject({
      transmissivityM2S: 0.01,
      transmissivityM2Day: 864,
    });
    expect(() => run("hydraulic-transmissivity", { thicknessM: "0" })).toThrow("input");
    expect(() => run("hydraulic-transmissivity", { hydraulicConductivityMPerS: "-1e-4" })).toThrow("input");

    const th = run("theis-drawdown") as { drawdownM: number; wellFunction: number; u: number };
    expect(th.u).toBeCloseTo(0.00005, 12);
    expect(th.wellFunction).toBeCloseTo(9.326321887, 7);
    expect(th.drawdownM).toBeCloseTo(1.4843302292, 8);
    const large = run("theis-drawdown", {
      pumpingRateM3Day: "100",
      transmissivityM2Day: "100",
      storativity: "0.1",
      distanceM: "100",
      timeDay: "0.25",
    }) as { wellFunction: number };
    expect(large.wellFunction).toBeCloseTo(0.0000041569689297, 14);
    expect(() => run("theis-drawdown", { storativity: "1.5" })).toThrow("input");
    expect(() => run("theis-drawdown", { timeDay: "0" })).toThrow("input");
    expect(() => run("theis-drawdown", { distanceM: "-10" })).toThrow("input");
  });
});

describe("batch 36 agronomy formulas", () => {
  it("computes root-zone storage and available water", () => {
    expect(run("soil-water-storage")).toMatchObject({ storageMm: 150, storageM3PerHa: 1500 });
    expect(run("soil-water-storage", { volumetricWaterContent: "0" })).toMatchObject({ storageMm: 0, storageM3PerHa: 0 });
    expect(() => run("soil-water-storage", { volumetricWaterContent: "1.2" })).toThrow("input");
    expect(() => run("soil-water-storage", { rootDepthMm: "0" })).toThrow("input");

    expect(run("available-water")).toMatchObject({ totalAvailableWaterMm: 90, readilyAvailableWaterMm: 45 });
    expect(run("available-water", { depletionFraction: "1" })).toMatchObject({ totalAvailableWaterMm: 90, readilyAvailableWaterMm: 90 });
    expect(() => run("available-water", { wiltingPoint: "0.32" })).toThrow("input");
    expect(() => run("available-water", { fieldCapacity: "1.1" })).toThrow("input");
    expect(() => run("available-water", { depletionFraction: "0" })).toThrow("input");
  });
});

describe("batch 36 math formulas", () => {
  it("interpolates with PCHIP and computes a DFT spectrum", () => {
    const pc = run("pchip-interpolation") as { value: number; slope: number; segment: number };
    expect(pc.value).toBeCloseTo(2.21875, 10);
    expect(pc.slope).toBeCloseTo(3.1875, 10);
    expect(pc.segment).toBe(2);
    const linear = run("pchip-interpolation", { x: "0, 1, 2, 3", y: "1, 3, 5, 7", queryX: "1.5" }) as {
      value: number;
      slope: number;
      segment: number;
    };
    expect(linear.value).toBeCloseTo(4, 10);
    expect(linear.slope).toBeCloseTo(2, 10);
    expect(linear.segment).toBe(2);
    expect((run("pchip-interpolation", { x: "0, 1, 2", y: "0, 0, 1", queryX: "0.5" }) as { value: number }).value).toBe(0);
    expect(() => run("pchip-interpolation", { queryX: "5" })).toThrow("input");
    expect(() => run("pchip-interpolation", { x: "0, 0, 1" })).toThrow("input");
    expect(() => run("pchip-interpolation", { y: "1, 2" })).toThrow("input");

    const fft = run("fft-spectrum") as {
      dominantFrequencyBin: number;
      dominantFrequencyHz: number;
      peakMagnitude: number;
      magnitudes: string;
      points: number;
    };
    expect(fft.dominantFrequencyBin).toBe(2);
    expect(fft.dominantFrequencyHz).toBeCloseTo(0.25, 10);
    expect(fft.peakMagnitude).toBeCloseTo(4, 10);
    expect(fft.magnitudes).toBe("0, 0, 4, 0, 0");
    expect(fft.points).toBe(8);
    expect((run("fft-spectrum", { sampleRateHz: "10" }) as { dominantFrequencyHz: number }).dominantFrequencyHz).toBeCloseTo(2.5, 10);
    expect(run("fft-spectrum", { signal: "1, 1, 1, 1" })).toMatchObject({
      dominantFrequencyBin: 0,
      peakMagnitude: 4,
      magnitudes: "4, 0, 0",
      points: 4,
    });
    expect(() => run("fft-spectrum", { signal: "1" })).toThrow("input");
    expect(() => run("fft-spectrum", { sampleRateHz: "0" })).toThrow("input");
    expect(() => run("fft-spectrum", { signal: Array.from({ length: 65 }, () => "1").join(", ") })).toThrow("input");
  });
});

describe("batch 36 SHAKE256 XOF", () => {
  it("matches known SHAKE256 vectors and squeezes arbitrary lengths", () => {
    expect(run("shake256-xof")).toMatchObject({
      digestHex: "483366601360a8771c6863080cc4114d8db44530f8f1e1ee4f94ea37e78b5739",
      outputBits: 256,
      inputBytes: 3,
    });
    expect(run("shake256-xof", { text: "" })).toMatchObject({
      digestHex: "46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f",
      inputBytes: 0,
    });
    expect(run("shake256-xof", { text: "The quick brown fox jumps over the lazy dog" })).toMatchObject({
      digestHex: "2f671343d9b2e1604dc9dcf0753e5fe15c7c64a0d283cbbf722d411a0e36f6ca",
      inputBytes: 43,
    });
    // XOF 前缀一致性：短输出等于长输出的前缀
    expect(run("shake256-xof", { outputBytes: "16" })).toMatchObject({
      digestHex: "483366601360a8771c6863080cc4114d",
      outputBits: 128,
    });
    expect(run("shake256-xof", { outputBytes: "1" })).toMatchObject({ digestHex: "48", outputBits: 8 });
    expect(() => run("shake256-xof", { outputBytes: "0" })).toThrow("input");
    expect(() => run("shake256-xof", { outputBytes: "513" })).toThrow("input");
    expect(() => run("shake256-xof", { outputBytes: "1.5" })).toThrow("input");
  });
});
