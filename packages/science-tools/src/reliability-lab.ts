/**
 * 系统可靠度与冗余设计实验室：
 * 串联 / 并联 / k-out-of-n 表决系统在 Weibull 部件寿命下的任务可靠度、系统可靠度曲线与数值积分 MTTF。
 */

export const RELIABILITY_MODELS = ["series", "parallel", "koutofn"] as const;
export type ReliabilityModel = (typeof RELIABILITY_MODELS)[number];

export interface ReliabilityInput {
  /** series = 串联；parallel = 全并联（1-out-of-n）；koutofn = n 中取 k */
  model: ReliabilityModel;
  /** 部件数量 2–8 */
  components: number;
  /** k-out-of-n 所需最少正常部件数（1–components），仅 koutofn 使用 */
  k?: number;
  /** Weibull 形状参数 β（0.8–6，<1 早期失效、=1 指数、>1 老化） */
  weibullShape: number;
  /** Weibull 尺度参数 η（特征寿命，小时） */
  weibullScaleH: number;
  /** 任务时间（小时） */
  missionTimeH: number;
}

export interface ReliabilityPoint {
  timeH: number;
  componentR: number;
  systemR: number;
}

export interface ReliabilityResult {
  model: ReliabilityModel;
  components: number;
  k: number;
  weibullShape: number;
  weibullScaleH: number;
  missionTimeH: number;
  /** 单个部件在任务时间内的可靠度 */
  componentR: number;
  /** 系统在任务时间内的可靠度 */
  systemR: number;
  /** 系统失效概率（%） */
  systemFailPct: number;
  /** 数值积分得到的系统平均无故障时间 MTTF（小时） */
  mttfSystemH: number;
  /** 单个部件的 MTTF（小时） */
  mttfComponentH: number;
  /** 系统可靠度随时间变化曲线（101 点，至 2.6 倍任务时间） */
  curve: ReliabilityPoint[];
  curveEndH: number;
}

const MTTF_X_MAX = 40;
const MTTF_PANELS = 4000;

function validateInput(input: ReliabilityInput): void {
  if (!RELIABILITY_MODELS.includes(input.model)) throw new Error("input");
  if (!Number.isInteger(input.components) || input.components < 2 || input.components > 8) {
    throw new Error("input");
  }
  if (input.model === "koutofn") {
    const k = input.k;
    if (k === undefined || !Number.isInteger(k) || k < 1 || k > input.components) {
      throw new Error("input");
    }
  }
  const nums = [input.weibullShape, input.weibullScaleH, input.missionTimeH];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.weibullShape < 0.8 || input.weibullShape > 6) throw new Error("input");
  if (input.weibullScaleH < 10 || input.weibullScaleH > 200000) throw new Error("input");
  if (input.missionTimeH < 0.1 || input.missionTimeH > 200000) throw new Error("input");
}

function comb(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let out = 1;
  for (let i = 1; i <= r; i += 1) out = (out * (n - r + i)) / i;
  return Math.round(out);
}

/** 给定部件可靠度 r，计算串联/并联/k-out-of-n 系统可靠度。 */
function systemFromComponent(
  model: ReliabilityModel,
  n: number,
  k: number,
  r: number,
): number {
  if (model === "series") return Math.pow(r, n);
  if (model === "parallel") return 1 - Math.pow(1 - r, n);
  let sum = 0;
  for (let i = k; i <= n; i += 1) {
    sum += comb(n, i) * Math.pow(r, i) * Math.pow(1 - r, n - i);
  }
  return Math.min(1, Math.max(0, sum));
}

function componentReliabilityAt(t: number, shape: number, scale: number): number {
  if (t <= 0) return 1;
  return Math.exp(-Math.pow(t / scale, shape));
}

/** 求解系统任务可靠度、可靠度曲线与 MTTF。 */
export function solveReliability(input: ReliabilityInput): ReliabilityResult {
  validateInput(input);
  const n = input.components;
  const k = input.model === "koutofn" ? input.k! : 1;
  const beta = input.weibullShape;
  const eta = input.weibullScaleH;
  const t = input.missionTimeH;
  const componentR = componentReliabilityAt(t, beta, eta);
  const systemR = systemFromComponent(input.model, n, k, componentR);

  // MTTF = η ∫₀^∞ R_sys(x) dx，x = t/η；Simpson 积分，x 上限 40 足够覆盖 β ≥ 0.8 的尾部
  const h = MTTF_X_MAX / MTTF_PANELS;
  let integrSys = 0;
  let integrComp = 0;
  for (let i = 0; i <= MTTF_PANELS; i += 1) {
    const x = i * h;
    const w = i === 0 || i === MTTF_PANELS ? 1 : i % 2 === 0 ? 2 : 4;
    const r = Math.exp(-Math.pow(x, beta));
    integrComp += w * r;
    integrSys += w * systemFromComponent(input.model, n, k, r);
  }
  const mttfComponentH = eta * (integrComp * h) / 3;
  const mttfSystemH = eta * (integrSys * h) / 3;

  const curveEndH = Math.max(t * 2.6, 1);
  const curve: ReliabilityPoint[] = [];
  for (let i = 0; i <= 100; i += 1) {
    const time = (curveEndH * i) / 100;
    const rc = componentReliabilityAt(time, beta, eta);
    curve.push({
      timeH: time,
      componentR: rc,
      systemR: systemFromComponent(input.model, n, k, rc),
    });
  }

  return {
    model: input.model,
    components: n,
    k,
    weibullShape: beta,
    weibullScaleH: eta,
    missionTimeH: t,
    componentR,
    systemR,
    systemFailPct: (1 - systemR) * 100,
    mttfSystemH,
    mttfComponentH,
    curve,
    curveEndH,
  };
}
