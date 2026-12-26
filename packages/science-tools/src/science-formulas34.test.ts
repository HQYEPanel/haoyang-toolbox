import { describe, expect, it } from "vitest";
import { getFormulaSpec } from "./index";

function run(id: string, raw?: Record<string, string>): Record<string, number | string> {
  const spec = getFormulaSpec(id);
  if (!spec) throw new Error(`missing spec ${id}`);
  const values: Record<string, string> = {};
  for (const field of spec.fields) values[field.key] = field.defaultValue;
  return spec.compute({ ...values, ...(raw ?? {}) });
}

describe("batch 34 classical ciphers", () => {
  it("shifts with caesar, vigenere, affine, atbash and rail fence", () => {
    expect(run("caesar-cipher")).toMatchObject({ cipherText: "Khoor, Zruog!", effectiveShift: 3 });
    expect(run("caesar-cipher", { shift: "-3" })).toMatchObject({ cipherText: "Ebiil, Tloia!", effectiveShift: 23 });
    expect(run("caesar-cipher", { text: "abc", shift: "29" })).toMatchObject({ cipherText: "def", effectiveShift: 3 });
    expect(() => run("caesar-cipher", { shift: "1.5" })).toThrow("input");
    expect(() => run("caesar-cipher", { text: "  " })).toThrow("input");

    expect(run("vigenere-cipher")).toMatchObject({ cipherText: "Lxfopv ef rnhr", keywordLength: 5 });
    expect(run("vigenere-cipher", { text: "abc", keyword: "abc" })).toMatchObject({ cipherText: "ace", keywordLength: 3 });
    expect(() => run("vigenere-cipher", { keyword: "ab1" })).toThrow("input");

    expect(run("affine-cipher")).toMatchObject({ cipherText: "Ihhwvc Swfrcp", inverseA: 21 });
    expect(run("affine-cipher", { shiftB: "34" })).toMatchObject({ cipherText: "Ihhwvc Swfrcp" });
    expect(() => run("affine-cipher", { multiplierA: "2" })).toThrow("input");
    expect(() => run("affine-cipher", { multiplierA: "13" })).toThrow("input");

    expect(run("atbash-cipher")).toMatchObject({ cipherText: "Svool, Dliow!" });
    expect(run("atbash-cipher", { text: "Svool" })).toMatchObject({ cipherText: "Hello" });

    expect(run("rail-fence")).toMatchObject({ cipherText: "WECRLTEERDSOEEFEAOCAIVDEN", railCount: 3 });
    expect(run("rail-fence", { text: "HELLOWORLD", rails: "2" })).toMatchObject({ cipherText: "HLOOLELWRD", railCount: 2 });
    expect(run("rail-fence", { text: "ABC", rails: "10" })).toMatchObject({ cipherText: "ABC", railCount: 10 });
    expect(() => run("rail-fence", { rails: "1" })).toThrow("input");
    expect(() => run("rail-fence", { rails: "21" })).toThrow("input");
  });
});

describe("batch 34 analysis, checksum and finite field", () => {
  it("computes coincidence index, Hamming distance, CRC-32, GF(256) product, entropy", () => {
    const ic = run("index-coincidence") as { letters: number; distinctLetters: number; indexOfCoincidence: number };
    expect(ic.letters).toBe(35);
    expect(ic.distinctLetters).toBe(26);
    expect(ic.indexOfCoincidence).toBeCloseTo(0.02184874, 8);
    expect(run("index-coincidence", { text: "AAAA" })).toMatchObject({ letters: 4, distinctLetters: 1, indexOfCoincidence: 1 });
    expect(() => run("index-coincidence", { text: "a" })).toThrow("input");
    expect(() => run("index-coincidence", { text: "123" })).toThrow("input");

    expect(run("bit-hamming")).toMatchObject({ hammingDistance: 8, commonBits: 0 });
    expect(run("bit-hamming", { byteA: "255", byteB: "240" })).toMatchObject({ hammingDistance: 4, commonBits: 4 });
    expect(() => run("bit-hamming", { byteA: "256" })).toThrow("input");
    expect(() => run("bit-hamming", { byteB: "-1" })).toThrow("input");

    expect(run("crc32-checksum")).toMatchObject({ crc32Hex: "cbf43926", crc32Decimal: 3421780262 });
    expect(run("crc32-checksum", { text: "a" })).toMatchObject({ crc32Hex: "e8b7be43", crc32Decimal: parseInt("e8b7be43", 16) });
    expect(() => run("crc32-checksum", { text: "" })).toThrow("input");

    expect(run("gf256-multiply")).toMatchObject({ product: 193, productHex: "c1" });
    expect(run("gf256-multiply", { a: "0", b: "171" })).toMatchObject({ product: 0, productHex: "00" });
    expect(run("gf256-multiply", { a: "1", b: "171" })).toMatchObject({ product: 171, productHex: "ab" });
    expect(() => run("gf256-multiply", { a: "256" })).toThrow("input");
    expect(() => run("gf256-multiply", { b: "1.5" })).toThrow("input");

    const ent = run("byte-entropy") as { byteLength: number; distinctBytes: number; entropyBitsPerByte: number };
    expect(ent.byteLength).toBe(13);
    expect(ent.distinctBytes).toBe(10);
    expect(ent.entropyBitsPerByte).toBeCloseTo(3.2389012566, 9);
    expect(run("byte-entropy", { text: "aaaa" })).toMatchObject({ byteLength: 4, distinctBytes: 1, entropyBitsPerByte: 0 });
    const cjk = run("byte-entropy", { text: "你好" }) as { byteLength: number; distinctBytes: number; entropyBitsPerByte: number };
    expect(cjk.byteLength).toBe(6);
    expect(cjk.distinctBytes).toBe(5);
    expect(cjk.entropyBitsPerByte).toBeCloseTo(-(4 * (1 / 6) * Math.log2(1 / 6) + (1 / 3) * Math.log2(1 / 3)), 10);
    expect(() => run("byte-entropy", { text: "   " })).toThrow("input");
  });
});

describe("batch 34 number theory", () => {
  it("solves CRT, primality, totient, multiplicative order and PKCS#7 padding", () => {
    expect(run("chinese-remainder")).toMatchObject({ solution: 23, modulus: 105 });
    expect(run("chinese-remainder", { a1: "0", m1: "2", a2: "0", m2: "3", a3: "0", m3: "5" })).toMatchObject({ solution: 0, modulus: 30 });
    expect(() => run("chinese-remainder", { m1: "4", m2: "6" })).toThrow("input");
    expect(() => run("chinese-remainder", { a1: "3", m1: "3" })).toThrow("input");
    expect(() => run("chinese-remainder", { m1: "1" })).toThrow("input");

    expect(run("prime-check")).toMatchObject({ isPrime: 1, smallestFactor: 97 });
    expect(run("prime-check", { n: "91" })).toMatchObject({ isPrime: 0, smallestFactor: 7 });
    expect(run("prime-check", { n: "2" })).toMatchObject({ isPrime: 1, smallestFactor: 2 });
    expect(run("prime-check", { n: "1" })).toMatchObject({ isPrime: 0, smallestFactor: 0 });
    expect(run("prime-check", { n: "1000000000000" })).toMatchObject({ isPrime: 0, smallestFactor: 2 });
    expect(run("prime-check", { n: "1000000007" })).toMatchObject({ isPrime: 1, smallestFactor: 1000000007 });
    expect(() => run("prime-check", { n: "2.5" })).toThrow("input");
    expect(() => run("prime-check", { n: "1000000000001" })).toThrow("input");

    expect(run("euler-totient")).toMatchObject({ totient: 12, distinctPrimes: 2 });
    expect(run("euler-totient", { n: "1" })).toMatchObject({ totient: 1, distinctPrimes: 0 });
    expect(run("euler-totient", { n: "97" })).toMatchObject({ totient: 96, distinctPrimes: 1 });
    expect(run("euler-totient", { n: "100" })).toMatchObject({ totient: 40, distinctPrimes: 2 });
    expect(() => run("euler-totient", { n: "0" })).toThrow("input");

    expect(run("multiplicative-order")).toMatchObject({ order: 6, phi: 6 });
    expect(run("multiplicative-order", { a: "3", modulus: "7" })).toMatchObject({ order: 6, phi: 6 });
    expect(run("multiplicative-order", { a: "10", modulus: "9" })).toMatchObject({ order: 1, phi: 6 });
    expect(run("multiplicative-order", { a: "2", modulus: "15" })).toMatchObject({ order: 4, phi: 8 });
    expect(() => run("multiplicative-order", { a: "2", modulus: "8" })).toThrow("input");
    expect(() => run("multiplicative-order", { a: "0", modulus: "7" })).toThrow("input");
    expect(() => run("multiplicative-order", { modulus: "1" })).toThrow("input");

    expect(run("pkcs7-padding")).toMatchObject({ paddingLength: 12, paddedLength: 32, blocks: 2 });
    expect(run("pkcs7-padding", { dataLength: "32", blockSize: "16" })).toMatchObject({ paddingLength: 16, paddedLength: 48, blocks: 3 });
    expect(run("pkcs7-padding", { dataLength: "5", blockSize: "1" })).toMatchObject({ paddingLength: 1, paddedLength: 6, blocks: 6 });
    expect(() => run("pkcs7-padding", { blockSize: "256" })).toThrow("input");
    expect(() => run("pkcs7-padding", { blockSize: "0" })).toThrow("input");
    expect(() => run("pkcs7-padding", { dataLength: "-1" })).toThrow("input");
  });
});

describe("batch 34 agronomy formulas", () => {
  it("computes vapor pressure, slope, altitude pressure and irrigation", () => {
    const svp = run("saturation-vapor-pressure") as { esKpa: number; esHpa: number };
    expect(svp.esKpa).toBeCloseTo(3.1677777, 6);
    expect(svp.esHpa).toBeCloseTo(31.677777, 5);
    expect((run("saturation-vapor-pressure", { tempC: "0" }) as { esKpa: number }).esKpa).toBeCloseTo(0.6108, 10);
    expect(() => run("saturation-vapor-pressure", { tempC: "-50" })).toThrow("input");
    expect(() => run("saturation-vapor-pressure", { tempC: "100" })).toThrow("input");

    const avp = run("actual-vapor-pressure") as { esKpa: number; eaKpa: number; dewPointC: number };
    expect(avp.esKpa).toBeCloseTo(3.1677777, 6);
    expect(avp.eaKpa).toBeCloseTo(1.90066663, 7);
    expect(avp.dewPointC).toBeCloseTo(16.6956218, 6);
    expect((run("actual-vapor-pressure", { relativeHumidityPercent: "100" }) as { dewPointC: number }).dewPointC).toBeCloseTo(25, 6);
    expect(() => run("actual-vapor-pressure", { relativeHumidityPercent: "0" })).toThrow("input");
    expect(() => run("actual-vapor-pressure", { relativeHumidityPercent: "101" })).toThrow("input");

    expect((run("saturation-slope") as { slopeKpaPerC: number }).slopeKpaPerC).toBeCloseTo(0.1886818268, 9);

    const alt = run("altitude-air-pressure") as { pressureKpa: number; ratioToSeaLevel: number };
    expect(alt.pressureKpa).toBeCloseTo(89.8745604, 6);
    expect(alt.ratioToSeaLevel).toBeCloseTo(0.88699295, 7);
    expect(run("altitude-air-pressure", { altitudeM: "0" })).toMatchObject({ pressureKpa: 101.325, ratioToSeaLevel: 1 });
    expect(() => run("altitude-air-pressure", { altitudeM: "20001" })).toThrow("input");
    expect(() => run("altitude-air-pressure", { altitudeM: "-501" })).toThrow("input");

    expect((run("crop-evapotranspiration") as { etcMm: number }).etcMm).toBeCloseTo(5.5, 10);
    expect((run("crop-evapotranspiration", { etoMm: "0" }) as { etcMm: number }).etcMm).toBe(0);
    expect(() => run("crop-evapotranspiration", { kc: "0" })).toThrow("input");

    expect(run("net-irrigation")).toMatchObject({ netIrrigationMm: 4 });
    expect((run("net-irrigation") as { rainSharePercent: number }).rainSharePercent).toBeCloseTo(33.3333333, 7);
    const wet = run("net-irrigation", { effectiveRainMm: "10" }) as { netIrrigationMm: number; rainSharePercent: number };
    expect(wet.netIrrigationMm).toBe(0);
    expect(wet.rainSharePercent).toBe(100);
    expect(() => run("net-irrigation", { etcMm: "0" })).toThrow("input");
    expect(() => run("net-irrigation", { effectiveRainMm: "-1" })).toThrow("input");

    expect(run("gross-irrigation")).toMatchObject({ grossMm: 5, lossMm: 1 });
    expect(run("gross-irrigation", { efficiencyPercent: "100" })).toMatchObject({ grossMm: 4, lossMm: 0 });
    expect(() => run("gross-irrigation", { efficiencyPercent: "0" })).toThrow("input");
    expect(() => run("gross-irrigation", { efficiencyPercent: "101" })).toThrow("input");

    expect(run("irrigation-volume")).toMatchObject({ volumeM3: 100, volumeLiters: 100000 });
    expect(run("irrigation-volume", { areaHa: "2", depthMm: "25" })).toMatchObject({ volumeM3: 500, volumeLiters: 500000 });
    expect(run("irrigation-volume", { areaHa: "0" })).toMatchObject({ volumeM3: 0, volumeLiters: 0 });
    expect(() => run("irrigation-volume", { areaHa: "-1" })).toThrow("input");
  });

  it("computes soil porosity, pore filling and LAI", () => {
    const sp = run("soil-porosity") as { porosity: number; porosityPercent: number };
    expect(sp.porosity).toBeCloseTo(0.5094339623, 9);
    expect(sp.porosityPercent).toBeCloseTo(50.94339623, 7);
    expect(() => run("soil-porosity", { bulkDensity: "2.65" })).toThrow("input");
    expect(() => run("soil-porosity", { particleDensity: "0" })).toThrow("input");

    const wf = run("soil-water-filled") as { waterFilledPercent: number; airFilledPercent: number };
    expect(wf.waterFilledPercent).toBeCloseTo(55.5555556, 7);
    expect(wf.airFilledPercent).toBeCloseTo(44.4444444, 7);
    expect(run("soil-water-filled", { volumetricWaterContent: "0.45", porosity: "0.45" })).toMatchObject({ waterFilledPercent: 100, airFilledPercent: 0 });
    expect(run("soil-water-filled", { volumetricWaterContent: "0" })).toMatchObject({ waterFilledPercent: 0, airFilledPercent: 100 });
    expect(() => run("soil-water-filled", { volumetricWaterContent: "0.5" })).toThrow("input");
    expect(() => run("soil-water-filled", { porosity: "1.1" })).toThrow("input");

    const lai = run("leaf-area-index") as { lai: number; interceptedPercent: number };
    expect(lai.lai).toBeCloseTo(4, 10);
    expect(lai.interceptedPercent).toBeCloseTo(86.46647168, 8);
    expect(run("leaf-area-index", { leafAreaM2: "0" })).toMatchObject({ lai: 0, interceptedPercent: 0 });
    expect(() => run("leaf-area-index", { groundAreaM2: "0" })).toThrow("input");
  });
});

describe("batch 34 aerospace formulas", () => {
  it("computes orbit geometry, footprint, sound speed, Mach, drag and J2 precession", () => {
    const cs = run("circular-speed") as { speedKms: number; periodMin: number };
    expect(cs.speedKms).toBeCloseTo(7.6725986484, 9);
    expect(cs.periodMin).toBeCloseTo(92.4142516, 7);
    expect(() => run("circular-speed", { altitudeKm: "-1" })).toThrow("input");
    expect(() => run("circular-speed", { mu: "0" })).toThrow("input");

    expect(run("periapsis-radius")).toMatchObject({ periapsisKm: 6300, periapsisAltitudeKm: -71 });
    expect(run("periapsis-radius", { eccentricity: "0" })).toMatchObject({ periapsisKm: 7000, periapsisAltitudeKm: 629 });
    expect(() => run("periapsis-radius", { eccentricity: "1" })).toThrow("input");
    expect(() => run("periapsis-radius", { semiMajorAxisKm: "0" })).toThrow("input");

    const ap = run("apoapsis-radius") as { apoapsisKm: number; apoapsisAltitudeKm: number };
    expect(ap.apoapsisKm).toBeCloseTo(7700.000000000001, 6);
    expect(ap.apoapsisAltitudeKm).toBeCloseTo(1329.000000000001, 6);
    expect(run("apoapsis-radius", { eccentricity: "0" })).toMatchObject({ apoapsisKm: 7000, apoapsisAltitudeKm: 629 });
    expect(() => run("apoapsis-radius", { eccentricity: "-0.1" })).toThrow("input");

    const hf = run("horizon-footprint") as { groundRadiusKm: number; centralAngleDeg: number; footprintAreaKm2: number };
    expect(hf.groundRadiusKm).toBeCloseTo(2445.4968522, 6);
    expect(hf.centralAngleDeg).toBeCloseTo(21.99288156, 7);
    expect(hf.footprintAreaKm2).toBeCloseTo(18558596.7075, 3);
    expect(run("horizon-footprint", { altitudeKm: "0", minElevationDeg: "0" })).toMatchObject({ groundRadiusKm: 0, centralAngleDeg: 0, footprintAreaKm2: 0 });
    expect(() => run("horizon-footprint", { minElevationDeg: "90" })).toThrow("input");
    expect(() => run("horizon-footprint", { altitudeKm: "-1" })).toThrow("input");

    const sos = run("speed-of-sound") as { speedMs: number; speedKmh: number };
    expect(sos.speedMs).toBeCloseTo(343.2035821, 7);
    expect(sos.speedKmh).toBeCloseTo(1235.532896, 5);
    expect(() => run("speed-of-sound", { tempC: "-273.15" })).toThrow("input");
    expect(() => run("speed-of-sound", { gamma: "0.9" })).toThrow("input");
    expect(() => run("speed-of-sound", { molarMassGmol: "0" })).toThrow("input");

    const mach = run("mach-conversion") as { mach: number; soundSpeedMs: number; speedKmh: number };
    expect(mach.mach).toBeCloseTo(0.8816680032, 8);
    expect(mach.soundSpeedMs).toBeCloseTo(340.2641345, 7);
    expect(mach.speedKmh).toBeCloseTo(1080, 10);
    expect((run("mach-conversion", { speedMs: "0" }) as { mach: number }).mach).toBe(0);
    expect(() => run("mach-conversion", { speedMs: "-1" })).toThrow("input");
    expect(() => run("mach-conversion", { tempC: "-300" })).toThrow("input");

    const drag = run("aerodynamic-drag") as { dragN: number; dynamicPressurePa: number };
    expect(drag.dynamicPressurePa).toBeCloseTo(1531.25, 9);
    expect(drag.dragN).toBeCloseTo(459.375, 9);
    expect(run("aerodynamic-drag", { speedMs: "0" })).toMatchObject({ dragN: 0, dynamicPressurePa: 0 });
    expect(() => run("aerodynamic-drag", { densityKgM3: "-1" })).toThrow("input");

    const bc = run("ballistic-coefficient") as { ballisticCoeffKgM2: number; sectionalDensityKgM2: number };
    expect(bc.ballisticCoeffKgM2).toBeCloseTo(1666.6666667, 7);
    expect(bc.sectionalDensityKgM2).toBeCloseTo(500, 10);
    expect(() => run("ballistic-coefficient", { dragCoeff: "0" })).toThrow("input");
    expect(() => run("ballistic-coefficient", { massKg: "-1" })).toThrow("input");

    const j2 = run("j2-precession") as { raanRateDegDay: number; argPerigeeRateDegDay: number; periodMin: number };
    expect(j2.raanRateDegDay).toBeCloseTo(0.9990904826, 8);
    expect(j2.argPerigeeRateDegDay).toBeCloseTo(-3.241764389, 7);
    expect(j2.periodMin).toBeCloseTo(97.14194396, 6);
    const equatorial = run("j2-precession", { inclinationDeg: "0" }) as { raanRateDegDay: number; argPerigeeRateDegDay: number };
    expect(equatorial.raanRateDegDay).toBeLessThan(0);
    expect(equatorial.raanRateDegDay).toBeLessThan(j2.raanRateDegDay);
    expect(equatorial.argPerigeeRateDegDay).toBeGreaterThan(0);
    expect(() => run("j2-precession", { semiMajorAxisKm: "6371" })).toThrow("input");
    expect(() => run("j2-precession", { eccentricity: "1" })).toThrow("input");
    expect(() => run("j2-precession", { inclinationDeg: "181" })).toThrow("input");
  });
});

describe("batch 34 microbiology formulas", () => {
  it("computes generations, specific rate, exponential growth, lethality and Poisson zero count", () => {
    const gg = run("growth-generations") as { generations: number; doublingTimeH: number };
    expect(gg.generations).toBeCloseTo(6, 10);
    expect(gg.doublingTimeH).toBeCloseTo(0.8333333333, 9);
    expect(() => run("growth-generations", { finalCount: "1000" })).toThrow("input");
    expect(() => run("growth-generations", { initialCount: "0" })).toThrow("input");
    expect(() => run("growth-generations", { timeH: "0" })).toThrow("input");

    const gs = run("growth-specific-rate") as { specificRatePerH: number; doublingTimeH: number };
    expect(gs.specificRatePerH).toBeCloseTo(0.8317766167, 9);
    expect(gs.doublingTimeH).toBeCloseTo(0.8333333333, 9);
    expect(() => run("growth-specific-rate", { count2: "1000" })).toThrow("input");
    expect(() => run("growth-specific-rate", { intervalH: "0" })).toThrow("input");

    const ge = run("growth-exponential") as { finalCount: number; foldIncrease: number; generations: number };
    expect(ge.finalCount).toBeCloseTo(20085.5369232, 6);
    expect(ge.foldIncrease).toBeCloseTo(20.0855369232, 8);
    expect(ge.generations).toBeCloseTo(4.3280851227, 8);
    expect(run("growth-exponential", { specificRatePerH: "0" })).toMatchObject({ finalCount: 1000, foldIncrease: 1, generations: 0 });
    expect(() => run("growth-exponential", { specificRatePerH: "1000", timeH: "1000" })).toThrow("toolarge");
    expect(() => run("growth-exponential", { specificRatePerH: "-1" })).toThrow("input");
    expect(() => run("growth-exponential", { timeH: "-1" })).toThrow("input");

    const el = run("equivalent-lethality") as { lethalFactor: number; equivalentTimeMin: number };
    expect(el.lethalFactor).toBeCloseTo(0.2511886432, 9);
    expect(el.equivalentTimeMin).toBeCloseTo(0.2511886432, 9);
    expect(run("equivalent-lethality", { actualTempC: "121", timeMin: "5" })).toMatchObject({ lethalFactor: 1, equivalentTimeMin: 5 });
    expect(() => run("equivalent-lethality", { zValueC: "0" })).toThrow("input");
    expect(() => run("equivalent-lethality", { timeMin: "0" })).toThrow("input");
    expect(() => run("equivalent-lethality", { actualTempC: "10000" })).toThrow("toolarge");

    const pz = run("poisson-zero") as { zeroProbability: number; atLeastOneProbability: number };
    expect(pz.zeroProbability).toBeCloseTo(0.1353352832, 9);
    expect(pz.atLeastOneProbability).toBeCloseTo(0.8646647168, 9);
    expect(run("poisson-zero", { meanCount: "0" })).toMatchObject({ zeroProbability: 1, atLeastOneProbability: 0 });
    expect(run("poisson-zero", { meanCount: "1000" })).toMatchObject({ zeroProbability: 0, atLeastOneProbability: 1 });
    expect(() => run("poisson-zero", { meanCount: "-1" })).toThrow("input");
  });
});
