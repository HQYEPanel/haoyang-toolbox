/**
 * 薄膜干涉与增透膜实验室：空气/单层膜/基底系统的双界面菲涅尔干涉。
 * 计算 s/p 偏振反射系数、总反射率 R(λ)、R(d)、当前入射角与波长的 Rs/Rp/R，
 * 正入射四分之一波长膜厚与相应反射率，以及波长扫描的反射极小/极大位置。
 */

export interface ThinFilmInput {
  /** 膜层折射率 n1 */
  nFilm: number;
  /** 膜厚 d（nm） */
  thicknessNm: number;
  /** 基底折射率 n2 */
  nSubstrate: number;
  /** 入射光波长 λ（nm） */
  wavelengthNm: number;
  /** 入射角 θ0（deg，空气中） */
  angleDeg: number;
}

export interface ThinFilmPoint {
  x: number;
  r: number;
}

export interface ThinFilmResult {
  input: ThinFilmInput;
  /** 当前入射角、当前波长与膜厚下 s/p 偏振与平均反射率 */
  reflectanceS: number;
  reflectanceP: number;
  reflectanceAvg: number;
  /** 正入射、当前波长与膜厚下反射率 */
  reflectanceNormal: number;
  /** 膜内折射角（deg） */
  angleFilmDeg: number;
  /** 膜内单程相位厚度 δ（deg） */
  phaseDeg: number;
  /** 波长扫描曲线（400–800 nm，固定当前膜厚与入射角） */
  wavelengthCurve: ThinFilmPoint[];
  /** 膜厚扫描曲线（0–600 nm，固定当前波长与入射角） */
  thicknessCurve: ThinFilmPoint[];
  rMin: number;
  lambdaMinNm: number;
  rMax: number;
  lambdaMaxNm: number;
  /** 正入射四分之一波长膜厚 λ/(4 n1) */
  quarterWaveD: number;
  /** 取四分之一波长膜厚时的正入射反射率 */
  quarterWaveR: number;
  /** 增透膜理想条件 n1 ≈ √(n0·n2)（空气 n0=1，基底为当前 n2） */
  idealIndex: number;
}

interface Amplitude {
  s: number;
  p: number;
}

function interfaceAmplitudes(ni: number, nj: number, cosI: number, cosJ: number): Amplitude {
  return {
    s: (ni * cosI - nj * cosJ) / (ni * cosI + nj * cosJ),
    p: (nj * cosI - ni * cosJ) / (nj * cosI + ni * cosJ),
  };
}

/** 给定入射角（空气侧）与波长、厚度，返回反射率 */
function reflectanceAt(
  n1: number,
  d: number,
  n2: number,
  lambda: number,
  angleDeg: number,
): { s: number; p: number; avg: number; angleFilmDeg: number; phaseDeg: number } {
  const n0 = 1;
  const theta0 = (angleDeg * Math.PI) / 180;
  const sin0 = Math.sin(theta0);
  const cos0 = Math.cos(theta0);
  const sin1 = (n0 * sin0) / n1;
  const angleFilm = Math.asin(Math.min(1, sin1));
  const cos1 = Math.cos(angleFilm);
  const sin2 = (n1 * Math.sin(angleFilm)) / n2;
  const delta = (2 * Math.PI * n1 * d * cos1) / lambda;
  const phaseDeg = ((delta * 180) / Math.PI) % 180;
  if (Math.abs(sin2) >= 1) {
    // 膜到基底发生全反射：反射率 1
    return { s: 1, p: 1, avg: 1, angleFilmDeg: (angleFilm * 180) / Math.PI, phaseDeg };
  }
  const cos2 = Math.sqrt(Math.max(0, 1 - sin2 * sin2));
  const a01 = interfaceAmplitudes(n0, n1, cos0, cos1);
  const a12 = interfaceAmplitudes(n1, n2, cos1, cos2);
  const total = (r01: number, r12: number): number => {
    const cosD = Math.cos(2 * delta);
    const sinD = Math.sin(2 * delta);
    const nr = r01 + r12 * cosD;
    const ni = r12 * sinD;
    const dr = 1 + r01 * r12 * cosD;
    const di = r01 * r12 * sinD;
    const den = dr * dr + di * di;
    const re = (nr * dr + ni * di) / den;
    const im = (ni * dr - nr * di) / den;
    return re * re + im * im;
  };
  const rs = total(a01.s, a12.s);
  const rp = total(a01.p, a12.p);
  return {
    s: rs,
    p: rp,
    avg: (rs + rp) / 2,
    angleFilmDeg: (angleFilm * 180) / Math.PI,
    phaseDeg,
  };
}

export function solveThinFilm(input: ThinFilmInput): ThinFilmResult {
  const { nFilm: n1, thicknessNm: d, nSubstrate: n2, wavelengthNm: lambda, angleDeg } = input;
  if ([n1, d, n2, lambda, angleDeg].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (n1 < 1 || n1 > 4) throw new Error("input");
  if (d < 0 || d > 2000) throw new Error("input");
  if (n2 < 1 || n2 > 3.5) throw new Error("input");
  if (lambda < 300 || lambda > 1000) throw new Error("input");
  if (angleDeg < 0 || angleDeg > 89) throw new Error("input");

  const now = reflectanceAt(n1, d, n2, lambda, angleDeg);
  const norm = reflectanceAt(n1, d, n2, lambda, 0);

  const wavelengthCurve: ThinFilmPoint[] = [];
  for (let wl = 400; wl <= 800; wl += 10) {
    wavelengthCurve.push({ x: wl, r: reflectanceAt(n1, d, n2, wl, angleDeg).avg });
  }
  let rMin = Infinity;
  let rMax = -Infinity;
  let lambdaMin = wavelengthCurve[0]!.x;
  let lambdaMax = wavelengthCurve[0]!.x;
  for (const p of wavelengthCurve) {
    if (p.r < rMin) {
      rMin = p.r;
      lambdaMin = p.x;
    }
    if (p.r > rMax) {
      rMax = p.r;
      lambdaMax = p.x;
    }
  }

  const thicknessCurve: ThinFilmPoint[] = [];
  for (let dd = 0; dd <= 600; dd += 10) {
    thicknessCurve.push({ x: dd, r: reflectanceAt(n1, dd, n2, lambda, angleDeg).avg });
  }

  const quarterWaveD = lambda / (4 * n1);
  const quarterWaveR = reflectanceAt(n1, quarterWaveD, n2, lambda, 0).avg;

  return {
    input,
    reflectanceS: now.s,
    reflectanceP: now.p,
    reflectanceAvg: now.avg,
    reflectanceNormal: norm.avg,
    angleFilmDeg: now.angleFilmDeg,
    phaseDeg: now.phaseDeg,
    wavelengthCurve,
    thicknessCurve,
    rMin,
    lambdaMinNm: lambdaMin,
    rMax,
    lambdaMaxNm: lambdaMax,
    quarterWaveD,
    quarterWaveR,
    idealIndex: Math.sqrt(n2),
  };
}
