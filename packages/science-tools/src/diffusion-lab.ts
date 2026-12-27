/**
 * 一维扩散实验室：
 * 1) 半无限介质（semi）：恒定表面浓度 C0、初始浓度 0，C/C0 = erfc(x/(2√(Dt)))，
 *    给出浓度剖面、表面通量、单位面积累积渗透量、50% 与阈值穿透深度、到达指定深度的时间；
 * 2) 有限厚度平板（slab）：厚度 L 两侧恒定表面浓度，按分离变量级数给出浓度剖面、
 *    平均浓度/吸附量与达 95% 吸附所需时间。
 */

export const DIFFUSION_MODES = ["semi", "slab"] as const;
export type DiffusionMode = (typeof DIFFUSION_MODES)[number];

export interface DiffusionInput {
  mode: DiffusionMode;
  /** 扩散系数 D（m²/s） */
  diffusivityM2S: number;
  /** 表面浓度 C0（mol/m³） */
  surfaceConc: number;
  /** 扩散时间 t（s） */
  timeS: number;
  /** 采样位置 x（mm）；平板模式须不超过厚度 L */
  xMm: number;
  /** 平板厚度 L（mm），仅 slab 模式使用 */
  thicknessMm: number;
  /** 穿透阈值（%，表示 C/C0 = 阈值） */
  thresholdPct: number;
}

export interface DiffusionProfile {
  timeS: number;
  rel: number;
  xsMm: number[];
  ratios: number[];
}

export interface DiffusionCurvePoint {
  timeS: number;
  value: number;
}

export interface DiffusionResult {
  input: DiffusionInput;
  mode: DiffusionMode;
  ratioAtX: number;
  profiles: DiffusionProfile[];
  /** semi：阈值穿透深度（mm）；slab：吸附率（%） */
  curveKind: "depth" | "uptake";
  curve: DiffusionCurvePoint[];
  fourierNumber: number | null;
  flux: number | null;
  penetrated: number | null;
  x50Mm: number | null;
  xThresholdMm: number | null;
  timeForX: number | null;
  uptakePct: number | null;
  time95S: number | null;
  amountPerArea: number | null;
}

/** 互补误差函数 erfc(x)，Abramowitz–Stegun 7.1.26（绝对误差约 1.2e-7）。 */
export function diffusionErfc(x: number): number {
  if (!Number.isFinite(x)) throw new Error("input");
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const poly =
    -z * z -
    1.26551223 +
    t *
      (1.00002368 +
        t *
          (0.37409196 +
            t *
              (0.09678418 +
                t *
                  (-0.18628806 +
                    t *
                      (0.27886807 +
                        t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))));
  const r = t * Math.exp(poly);
  return x >= 0 ? r : 2 - r;
}

/** erfc 的反函数，p ∈ (0, 2)。 */
export function diffusionErfcInv(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 2) throw new Error("input");
  let lo = -8;
  let hi = 8;
  for (let i = 0; i < 90; i += 1) {
    const mid = (lo + hi) / 2;
    if (diffusionErfc(mid) > p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 有限厚度平板（两侧表面恒定 C0，初始 0）浓度比 C(x,t)/C0，xr = x/L ∈ [0,1]。 */
export function slabConcentration(xr: number, tv: number): number {
  if (!Number.isFinite(xr) || xr < 0 || xr > 1 || tv < 0) throw new Error("input");
  if (tv === 0) return xr === 0 || xr === 1 ? 1 : 0;
  const terms = tv < 1e-3 ? 80 : 30;
  let sum = 0;
  for (let m = 0; m < terms; m += 1) {
    const n = 2 * m + 1;
    const term = (Math.sin(n * Math.PI * xr) / n) * Math.exp(-n * n * Math.PI * Math.PI * tv);
    sum += term;
    if (Math.abs(term) < 1e-14 && m > 2) break;
  }
  const ratio = 1 - (4 / Math.PI) * sum;
  return Math.max(0, Math.min(1, ratio));
}

/** 有限厚度平板吸附分数 M_t / M∞ = 1 − (8/π²)·Σ exp(−n²π²Tv)/n²（n 为奇数）。 */
export function slabUptake(tv: number): number {
  if (!Number.isFinite(tv) || tv < 0) throw new Error("input");
  if (tv === 0) return 0;
  if (tv < 1e-3) return Math.min(1, (4 * Math.sqrt(tv)) / Math.sqrt(Math.PI));
  let sum = 0;
  for (let m = 0; m < 60; m += 1) {
    const n = 2 * m + 1;
    const term = Math.exp(-n * n * Math.PI * Math.PI * tv) / (n * n);
    sum += term;
    if (term < 1e-16 && m > 2) break;
  }
  return Math.max(0, Math.min(1, 1 - (8 / (Math.PI * Math.PI)) * sum));
}

function validateDiffusion(input: DiffusionInput): void {
  if (!(DIFFUSION_MODES as readonly string[]).includes(input.mode)) throw new Error("input");
  const nums = [
    input.diffusivityM2S,
    input.surfaceConc,
    input.timeS,
    input.xMm,
    input.thicknessMm,
    input.thresholdPct,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.diffusivityM2S < 1e-16 || input.diffusivityM2S > 1e-3) throw new Error("input");
  if (input.surfaceConc <= 0 || input.surfaceConc > 1e6) throw new Error("input");
  if (input.timeS < 1e-3 || input.timeS > 1e9) throw new Error("input");
  if (input.xMm < 0 || input.xMm > 1e6) throw new Error("input");
  if (input.thicknessMm < 0.001 || input.thicknessMm > 1e5) throw new Error("input");
  if (input.thresholdPct < 0.5 || input.thresholdPct > 49) throw new Error("input");
  if (input.mode === "slab" && input.xMm > input.thicknessMm + 1e-12) throw new Error("input");
}

/** 求解一维扩散浓度剖面、通量与穿透曲线。 */
export function solveDiffusion(input: DiffusionInput): DiffusionResult {
  validateDiffusion(input);
  const D = input.diffusivityM2S;
  const t = input.timeS;
  const thr = input.thresholdPct / 100;
  const xM = input.xMm / 1000;
  const profileTimes = [t / 4, t / 2, t];

  if (input.mode === "semi") {
    const sqrtDt = Math.sqrt(D * t);
    const ratioAtX = diffusionErfc(xM / (2 * sqrtDt));
    const xMaxM = Math.max(4.2 * sqrtDt, input.xMm / 1000 * 1.15, 1e-9);
    const xsMm: number[] = [];
    for (let i = 0; i <= 40; i += 1) xsMm.push(((xMaxM * i) / 40) * 1000);
    const profiles: DiffusionProfile[] = profileTimes.map((tk) => {
      const s = Math.sqrt(D * tk);
      return { timeS: tk, rel: tk / t, xsMm, ratios: xsMm.map((xm) => diffusionErfc(xm / 1000 / (2 * s))) };
    });
    const curve: DiffusionCurvePoint[] = [];
    for (let i = 0; i <= 60; i += 1) {
      const tk = (t * i) / 60;
      curve.push({ timeS: tk, value: 2 * Math.sqrt(D * tk) * diffusionErfcInv(thr) * 1000 });
    }
    const invThr = diffusionErfcInv(thr);
    const flux = input.surfaceConc * Math.sqrt(D / (Math.PI * t));
    const penetrated = 2 * input.surfaceConc * Math.sqrt((D * t) / Math.PI);
    const x50Mm = 2 * sqrtDt * diffusionErfcInv(0.5) * 1000;
    const xThresholdMm = 2 * sqrtDt * invThr * 1000;
    const timeForX = input.xMm === 0 ? 0 : Math.pow(xM / (2 * invThr), 2) / D;
    return {
      input,
      mode: "semi",
      ratioAtX,
      profiles,
      curveKind: "depth",
      curve,
      fourierNumber: null,
      flux,
      penetrated,
      x50Mm,
      xThresholdMm,
      timeForX,
      uptakePct: null,
      time95S: null,
      amountPerArea: null,
    };
  }

  const L = input.thicknessMm / 1000;
  const tv = (D * t) / (L * L);
  const xr = Math.min(1, Math.max(0, input.xMm / input.thicknessMm));
  const ratioAtX = slabConcentration(xr, tv);
  const xsMm: number[] = [];
  for (let i = 0; i <= 40; i += 1) xsMm.push((input.thicknessMm * i) / 40);
  const profiles: DiffusionProfile[] = profileTimes.map((tk) => {
    const tvk = (D * tk) / (L * L);
    return { timeS: tk, rel: tk / t, xsMm, ratios: xsMm.map((xm) => slabConcentration(xm / input.thicknessMm, tvk)) };
  });
  const uptake = slabUptake(tv);
  const curve: DiffusionCurvePoint[] = [];
  for (let i = 0; i <= 60; i += 1) {
    const tk = (t * i) / 60;
    curve.push({ timeS: tk, value: slabUptake((D * tk) / (L * L)) * 100 });
  }
  let lo = 0;
  let hi = 10;
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (slabUptake(mid) < 0.95) lo = mid;
    else hi = mid;
  }
  const time95S = (((lo + hi) / 2) * L * L) / D;
  return {
    input,
    mode: "slab",
    ratioAtX,
    profiles,
    curveKind: "uptake",
    curve,
    fourierNumber: tv,
    flux: null,
    penetrated: null,
    x50Mm: null,
    xThresholdMm: null,
    timeForX: null,
    uptakePct: uptake * 100,
    time95S,
    amountPerArea: input.surfaceConc * uptake * L,
  };
}
