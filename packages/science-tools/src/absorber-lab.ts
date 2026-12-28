/**
 * 填料吸收塔实验室：稀溶液线性平衡 y* = m·x 下的 Kraft 法与传质单元法。
 * 由进塔气相组成、回收率、液气比倍数求操作线、吸收因子、对数平均推动力、
 * 传质单元数 NOG/NOL、传质单元高度 HOG 与填料层高度 Z，并输出沿塔高浓度分布。
 */

export interface AbsorberInput {
  /** 进塔气体溶质摩尔分数 y1 */
  yIn: number;
  /** 溶质回收率（%，50–99.9） */
  recoveryPct: number;
  /** 进塔吸收剂中溶质摩尔分数 x2 */
  xIn: number;
  /** 相平衡斜率 m（y* = m·x） */
  equilibriumSlope: number;
  /** 惰性气体流量 G（kmol/h） */
  gasFlowKmolH: number;
  /** 实际液气比相对于最小液气比的倍数（1.05–4） */
  liquidRatioFactor: number;
  /** 体积传质系数 Kya（kmol/(m³·h)） */
  massTransferKya: number;
  /** 塔截面积 Ω（m²） */
  columnAreaM2: number;
}

export interface AbsorberProfilePoint {
  /** 距塔顶高度（m），塔顶 z = 0（y = y2，贫气），塔底 z = Z（y = y1，富气） */
  zM: number;
  /** 气相溶质摩尔分数 y */
  y: number;
  /** 液相溶质摩尔分数 x */
  x: number;
  /** 与液相平衡的气相摩尔分数 y* = m·x */
  yStar: number;
  /** 传质推动力 Δy = y − y* */
  drivingForce: number;
}

export interface AbsorberResult {
  input: AbsorberInput;
  /** 出塔气相组成 y2 */
  yOut: number;
  /** 出口液相组成 x1 */
  xOut: number;
  /** 与入塔气体平衡的液相组成 y1/m */
  x1Star: number;
  /** 最小液气比 (L/G)min */
  lgMin: number;
  /** 实际液气比 L/G */
  lgActual: number;
  /** 吸收剂流量 L（kmol/h） */
  liquidFlowKmolH: number;
  /** 吸收因子 A = L/(mG) */
  absorptionFactor: number;
  /** 塔底推动力 Δy1 = y1 − m·x1（富气入口端） */
  dyIn: number;
  /** 塔顶推动力 Δy2 = y2 − m·x2（贫气出口端） */
  dyOut: number;
  /** 对数平均推动力 Δy_lm */
  dyLm: number;
  /** 气相总传质单元数 NOG */
  ntu: number;
  /** 液相总传质单元数 NOL */
  ntuLiquid: number;
  /** 气相总传质单元高度 HOG（m） */
  htuM: number;
  /** 填料层高度 Z = HOG·NOG（m） */
  packingHeightM: number;
  /** 回收率（%） */
  removalPct: number;
  /** 沿塔高分布（41 点，塔顶到塔底） */
  profile: AbsorberProfilePoint[];
}

function validateAbsorber(input: AbsorberInput): void {
  const nums = [
    input.yIn,
    input.recoveryPct,
    input.xIn,
    input.equilibriumSlope,
    input.gasFlowKmolH,
    input.liquidRatioFactor,
    input.massTransferKya,
    input.columnAreaM2,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.yIn < 0.002 || input.yIn > 0.2) throw new Error("input");
  if (input.recoveryPct < 30 || input.recoveryPct > 99.9) throw new Error("input");
  if (input.xIn < 0 || input.xIn > 0.05) throw new Error("input");
  if (input.equilibriumSlope < 0.1 || input.equilibriumSlope > 10) throw new Error("input");
  if (input.gasFlowKmolH < 10 || input.gasFlowKmolH > 5000) throw new Error("input");
  if (input.liquidRatioFactor < 1.05 || input.liquidRatioFactor > 4) throw new Error("input");
  if (input.massTransferKya < 10 || input.massTransferKya > 2000) throw new Error("input");
  if (input.columnAreaM2 < 0.1 || input.columnAreaM2 > 100) throw new Error("input");
  const x1Star = input.yIn / input.equilibriumSlope;
  if (input.xIn >= x1Star * 0.95) throw new Error("input");
}

/** 求解填料吸收塔操作线与传质单元。 */
export function solveAbsorber(input: AbsorberInput): AbsorberResult {
  validateAbsorber(input);
  const m = input.equilibriumSlope;
  const y1 = input.yIn;
  const y2 = y1 * (1 - input.recoveryPct / 100);
  const x2 = input.xIn;
  const x1Star = y1 / m;
  const dyAtBottomCheck = y2 - m * x2;
  if (dyAtBottomCheck <= 0) throw new Error("input");

  const lgMin = (y1 - y2) / (x1Star - x2);
  const lgActual = lgMin * input.liquidRatioFactor;
  const L = lgActual * input.gasFlowKmolH;
  const x1 = x2 + (y1 - y2) / lgActual;

  const A = lgActual / m;
  const dyIn = y1 - m * x1;
  const dyOut = y2 - m * x2;
  if (dyIn <= 0 || dyOut <= 0) throw new Error("input");
  const ratio = dyIn / dyOut;
  const dyLm = Math.abs(ratio - 1) < 1e-7 ? dyOut : (dyIn - dyOut) / Math.log(ratio);
  const ntu = (y1 - y2) / dyLm;
  const htu = input.gasFlowKmolH / (input.massTransferKya * input.columnAreaM2);
  const Z = htu * ntu;
  const ntuLiquid = ntu / A;

  const B = 1 - 1 / A;
  const C = y2 / A - m * x2;
  const K = (input.massTransferKya * input.columnAreaM2) / input.gasFlowKmolH;
  const yAt = (z: number): number => {
    // z 自塔顶（z = 0，y = y2）量至塔底（z = Z，y = y1）
    if (Math.abs(B) < 1e-8) {
      return y2 + (y1 - y2) * (z / Z);
    }
    return (dyIn * Math.exp(-K * B * (Z - z)) - C) / B;
  };

  const profile: AbsorberProfilePoint[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const z = (Z * i) / 40;
    const y = Math.min(y1, Math.max(y2, yAt(z)));
    const x = x2 + (y - y2) / lgActual;
    const yStar = m * x;
    profile.push({ zM: z, y, x, yStar, drivingForce: y - yStar });
  }

  return {
    input,
    yOut: y2,
    xOut: x1,
    x1Star,
    lgMin,
    lgActual,
    liquidFlowKmolH: L,
    absorptionFactor: A,
    dyIn,
    dyOut,
    dyLm,
    ntu,
    ntuLiquid,
    htuM: htu,
    packingHeightM: Z,
    removalPct: input.recoveryPct,
    profile,
  };
}
