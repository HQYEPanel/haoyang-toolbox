/**
 * 喷管等熵流动与壅塞实验室。
 * 给定气体绝热指数 γ 与气体常数 R、总压 p0、总温 T0、喉部面积 A*、出口面积比 A_e/A*
 * 与背压 p_b，按一维等熵流计算临界参数、壅塞判据、质量流量、出口马赫数/压力/温度/
 * 速度与流动状态（亚声速、壅塞、完全膨胀/过膨胀），以及质量流量随背压比的变化曲线。
 */

export interface NozzleInput {
  /** 绝热指数 γ */
  gamma: number;
  /** 气体常数 R（J/(kg·K)） */
  gasConstant: number;
  /** 总压 p0（kPa，绝对） */
  stagnationPressureKpa: number;
  /** 总温 T0（K） */
  stagnationTempK: number;
  /** 喉部面积 A*（cm²） */
  throatAreaCm2: number;
  /** 出口面积比 A_e/A*（≥1） */
  areaRatio: number;
  /** 背压 p_b（kPa，绝对） */
  backPressureKpa: number;
}

export type NozzleRegime = "subsonic" | "choked" | "design" | "over";

export interface NozzleCurvePoint {
  pr: number;
  mdot: number;
}

export interface NozzleResult {
  input: NozzleInput;
  /** 临界（喉部声速）压力比（喉部压力与总压之比） */
  criticalRatio: number;
  criticalTempK: number;
  criticalDensity: number;
  criticalVelocityMS: number;
  chokedMassFlowKgS: number;
  choked: boolean;
  /** 面积比对应的亚声速出口马赫数 */
  machSub: number;
  pressureRatioSub: number;
  /** 面积比超声速解与对应出口压力比（AR = 1 时为 1） */
  machSup: number;
  pressureRatioSup: number;
  exitMach: number;
  exitPressureKpa: number;
  exitTempK: number;
  exitDensity: number;
  exitVelocityMS: number;
  exitAreaCm2: number;
  massFlowKgS: number;
  regime: NozzleRegime;
  /** 流量–背压比曲线 */
  curve: NozzleCurvePoint[];
}

export function areaRatioFromMach(gamma: number, mach: number): number {
  const base = (2 / (gamma + 1)) * (1 + ((gamma - 1) / 2) * mach * mach);
  return (1 / mach) * Math.pow(base, (gamma + 1) / (2 * (gamma - 1)));
}

export function pressureRatioFromMach(gamma: number, mach: number): number {
  return Math.pow(1 + ((gamma - 1) / 2) * mach * mach, -gamma / (gamma - 1));
}

/** 由面积比求亚声速（M<1）或超声速（M>1）出口马赫数 */
export function machFromAreaRatio(gamma: number, areaRatio: number, supersonic: boolean): number {
  if (areaRatio < 1) throw new Error("input");
  if (areaRatio <= 1 + 1e-12) return 1;
  if (areaRatio > 60) throw new Error("input");
  if (!supersonic) {
    let lo = 1e-6;
    let hi = 1;
    for (let i = 0; i < 80; i += 1) {
      const mid = (lo + hi) / 2;
      if (areaRatioFromMach(gamma, mid) > areaRatio) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  let lo = 1;
  let hi = 30;
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (areaRatioFromMach(gamma, mid) < areaRatio) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function solveNozzle(input: NozzleInput): NozzleResult {
  const { gamma, gasConstant: R, stagnationPressureKpa: p0, stagnationTempK: T0, throatAreaCm2, areaRatio, backPressureKpa: pb } =
    input;
  if ([gamma, R, p0, T0, throatAreaCm2, areaRatio, pb].some((v) => !Number.isFinite(v))) throw new Error("input");
  if (gamma < 1.1 || gamma > 1.67) throw new Error("input");
  if (R < 100 || R > 3000) throw new Error("input");
  if (p0 < 100 || p0 > 10000) throw new Error("input");
  if (T0 < 200 || T0 > 2000) throw new Error("input");
  if (throatAreaCm2 < 0.5 || throatAreaCm2 > 500) throw new Error("input");
  if (areaRatio < 1 || areaRatio > 10) throw new Error("input");
  if (pb < 1 || pb >= p0) throw new Error("input");

  const astar = throatAreaCm2 * 1e-4; // m²
  const ae = astar * areaRatio;
  const pr = pb / p0;

  const criticalRatio = Math.pow(2 / (gamma + 1), gamma / (gamma - 1));
  const criticalTemp = (T0 * 2) / (gamma + 1);
  const p0Pa = p0 * 1000;
  const starDensity = (p0Pa * criticalRatio) / (R * criticalTemp);
  const criticalVelocity = Math.sqrt(gamma * R * criticalTemp);
  const chokedMassFlow = starDensity * criticalVelocity * astar;

  const machSub = machFromAreaRatio(gamma, areaRatio, false);
  const machSup = machFromAreaRatio(gamma, areaRatio, true);
  const prSub = pressureRatioFromMach(gamma, machSub);
  const prSup = pressureRatioFromMach(gamma, machSup);
  const choked = pr <= prSub;

  const massFlowAtRatio = (ratio: number): number => {
    if (ratio <= prSub) return chokedMassFlow;
    const pPa = p0Pa * ratio;
    const temp = T0 * Math.pow(ratio, (gamma - 1) / gamma);
    const rho = pPa / (R * temp);
    const mach = Math.sqrt((2 / (gamma - 1)) * (Math.pow(ratio, -(gamma - 1) / gamma) - 1));
    const vel = mach * Math.sqrt(gamma * R * temp);
    return rho * vel * ae;
  };

  let exitMach: number;
  let exitPressure: number;
  let exitTemp: number;
  let massFlow: number;
  let regime: NozzleRegime;
  if (!choked) {
    exitMach = Math.sqrt((2 / (gamma - 1)) * (Math.pow(pr, -(gamma - 1) / gamma) - 1));
    exitPressure = pb;
    exitTemp = T0 * Math.pow(pr, (gamma - 1) / gamma);
    massFlow = massFlowAtRatio(pr);
    regime = "subsonic";
  } else if (areaRatio <= 1 + 1e-12) {
    exitMach = 1;
    exitPressure = p0 * criticalRatio;
    exitTemp = criticalTemp;
    massFlow = chokedMassFlow;
    regime = "choked";
  } else {
    exitMach = machSup;
    exitPressure = p0 * prSup;
    exitTemp = T0 / (1 + ((gamma - 1) / 2) * machSup * machSup);
    massFlow = chokedMassFlow;
    regime = pr <= prSup ? "design" : "over";
  }
  const exitDensity = (exitPressure * 1000) / (R * exitTemp);
  const exitVelocity = exitMach * Math.sqrt(gamma * R * exitTemp);

  const curve: NozzleCurvePoint[] = [];
  for (let i = 0; i <= 140; i += 1) {
    const ratio = 0.005 + (0.99 * i) / 140;
    curve.push({ pr: ratio, mdot: massFlowAtRatio(ratio) });
  }

  return {
    input,
    criticalRatio,
    criticalTempK: criticalTemp,
    criticalDensity: starDensity,
    criticalVelocityMS: criticalVelocity,
    chokedMassFlowKgS: chokedMassFlow,
    choked,
    machSub,
    pressureRatioSub: prSub,
    machSup,
    pressureRatioSup: prSup,
    exitMach,
    exitPressureKpa: exitPressure,
    exitTempK: exitTemp,
    exitDensity,
    exitVelocityMS: exitVelocity,
    exitAreaCm2: throatAreaCm2 * areaRatio,
    massFlowKgS: massFlow,
    regime,
    curve,
  };
}
