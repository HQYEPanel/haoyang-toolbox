/**
 * 高斯光束与薄透镜变换实验室。
 * 初始束腰半径 w0、波长 λ、束腰到透镜距离 d1、薄透镜焦距 f。
 * 用复光束参数 q 与 ABCD 变换：q2 = f·q1/(f − q1)，得到透镜后新束腰尺寸、
 * 位置、瑞利长度、发散角，以及透镜前后光斑半径沿传播方向的曲线。
 */

export interface GaussianInput {
  /** 初始束腰半径 w0（μm） */
  waistUm: number;
  /** 波长 λ（nm） */
  wavelengthNm: number;
  /** 薄透镜焦距 f（mm） */
  focalMm: number;
  /** 初始束腰到透镜的距离 d1（mm） */
  lensDistanceMm: number;
}

export interface GaussianCurvePoint {
  zMm: number;
  wMm: number;
}

export interface GaussianResult {
  input: GaussianInput;
  waist0Mm: number;
  rayleigh0Mm: number;
  /** 透镜处入射光斑半径（mm） */
  wAtLensMm: number;
  /** 入射 q 参数（透镜面） */
  qAtLens: { re: number; im: number };
  /** 出射 q 参数（透镜面，参考面为透镜） */
  qAfter: { re: number; im: number };
  /** 透镜后束腰半径（mm） */
  waistAfterMm: number;
  /** 透镜后瑞利长度（mm） */
  rayleighAfterMm: number;
  /** 新束腰到透镜的距离（mm，负值表示在透镜前方/虚束腰） */
  waistAfterFromLensMm: number;
  /** 新束腰绝对位置（以初始束腰为 0，mm） */
  waistAfterPosMm: number;
  magnification: number;
  divergence0Mrad: number;
  divergenceAfterMrad: number;
  /** 出射光束接近准直（新瑞利长度极大） */
  collimated: boolean;
  curveBefore: GaussianCurvePoint[];
  curveAfter: GaussianCurvePoint[];
}

export function solveGaussian(input: GaussianInput): GaussianResult {
  const { waistUm, wavelengthNm, focalMm, lensDistanceMm: d1 } = input;
  if ([waistUm, wavelengthNm, focalMm, d1].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (waistUm < 10 || waistUm > 1000) throw new Error("input");
  if (wavelengthNm < 300 || wavelengthNm > 2000) throw new Error("input");
  if (focalMm < 5 || focalMm > 2000) throw new Error("input");
  if (d1 < 0 || d1 > 500) throw new Error("input");

  const w0 = waistUm / 1000; // mm
  const lambda = wavelengthNm * 1e-6; // mm
  const zR = (Math.PI * w0 * w0) / lambda;
  const wAtLens = w0 * Math.sqrt(1 + (d1 / zR) ** 2);

  const q1re = d1;
  const q1im = zR;
  const den = (focalMm - d1) ** 2 + zR * zR;
  const q2re = (focalMm * (d1 * (focalMm - d1) - zR * zR)) / den;
  const q2im = (focalMm * focalMm * zR) / den;
  const zR2 = q2im;
  const d2 = -q2re; // 新束腰相对透镜位置（向 +z 为正）
  const w0After = Math.sqrt((lambda * zR2) / Math.PI);
  const waistPos = d1 + d2;
  const magnif = w0After / w0;
  const div0 = (lambda / (Math.PI * w0)) * 1000; // mrad
  const divAfter = (lambda / (Math.PI * w0After)) * 1000;
  const collimated = zR2 > 2e4;

  const curveBefore: GaussianCurvePoint[] = [];
  const beforeN = 32;
  for (let i = 0; i <= beforeN; i += 1) {
    const z = (d1 * i) / beforeN;
    curveBefore.push({ zMm: z, wMm: w0 * Math.sqrt(1 + (z / zR) ** 2) });
  }
  const curveAfter: GaussianCurvePoint[] = [];
  const spanCap = Math.min(3000, Math.max(50, 6 * zR2));
  // 正常束腰画到束腰后 3 zR2 处；虚束腰（新束腰位于透镜前方，waistPos + 3 zR2 < d1）时
  // 至少覆盖透镜后一段距离，否则 zEnd 会被钳到 d1 导致整条曲线退化为一个点。
  const zEnd = Math.max(
    Math.min(waistPos + 3 * zR2, d1 + spanCap),
    d1 + Math.min(spanCap, Math.max(50, 3 * zR2)),
  );
  const afterN = 64;
  const end = Math.max(zEnd, d1 + 1e-6);
  for (let i = 0; i <= afterN; i += 1) {
    const z = d1 + ((end - d1) * i) / afterN;
    curveAfter.push({
      zMm: z,
      wMm: w0After * Math.sqrt(1 + ((z - waistPos) / zR2) ** 2),
    });
  }

  return {
    input,
    waist0Mm: w0,
    rayleigh0Mm: zR,
    wAtLensMm: wAtLens,
    qAtLens: { re: q1re, im: q1im },
    qAfter: { re: q2re, im: q2im },
    waistAfterMm: w0After,
    rayleighAfterMm: zR2,
    waistAfterFromLensMm: d2,
    waistAfterPosMm: waistPos,
    magnification: magnif,
    divergence0Mrad: div0,
    divergenceAfterMrad: divAfter,
    collimated,
    curveBefore,
    curveAfter,
  };
}
