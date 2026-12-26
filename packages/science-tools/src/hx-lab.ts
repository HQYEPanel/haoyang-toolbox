/**
 * 换热器 ε-NTU 与温度剖面实验室（纯函数）：
 * - 逆流（counterflow）与顺流（parallel flow）两种布置，已知热/冷流体入口温度、热容流率 Ch、Cc 与总传热系数×面积 UA；
 * - Cmin = min(Ch, Cc)，Cmax = max(Ch, Cc)，Cr = Cmin/Cmax，NTU = UA/Cmin；
 * - 效能 ε：
 *   逆流：Cr < 1 时 ε = [1 − exp(−NTU(1−Cr))] / [1 − Cr·exp(−NTU(1−Cr))]，Cr = 1 时 ε = NTU/(1+NTU)；
 *   顺流：ε = [1 − exp(−NTU(1+Cr))] / (1 + Cr)；
 * - 换热量 Q = ε·Cmin·(Th,in − Tc,in)（kW），出口温度 Th,out = Th,in − Q/Ch，Tc,out = Tc,in + Q/Cc；
 * - 对数平均温差 LMTD：逆流端差 (Th,in − Tc,out, Th,out − Tc,in)，顺流端差 (Th,in − Tc,in, Th,out − Tc,out)，
 *   满足 Q = UA·LMTD（ε-NTU 与 LMTD 两种方法严格等价）；
 * - 沿程温度剖面以累计换热量比例 ξ ∈ [0,1] 为坐标：逆流 Th = Th,in − ξQ/Ch、Tc = Tc,out + ξQ/Cc；
 *   顺流 Th = Th,in − ξQ/Ch、Tc = Tc,in + ξQ/Cc。
 */

export type HxMode = "counterflow" | "parallel";
export const HX_MODES = ["counterflow", "parallel"] as const;

export interface HxInput {
  /** 热流体入口温度（°C） */
  hotInlet: number;
  /** 热流体热容流率 Ch（kW/K） */
  hotCapacity: number;
  /** 冷流体入口温度（°C） */
  coldInlet: number;
  /** 冷流体热容流率 Cc（kW/K） */
  coldCapacity: number;
  /** 总传热能力 UA（kW/K） */
  ua: number;
  mode: HxMode;
}

export interface HxPoint {
  /** 沿程位置（0 为热流体入口侧，1 为热流体出口侧） */
  xi: number;
  hot: number;
  cold: number;
  deltaT: number;
}

export interface HxResult {
  input: HxInput;
  cMin: number;
  cMax: number;
  cr: number;
  ntu: number;
  effectiveness: number;
  /** 换热量（kW） */
  heatDuty: number;
  /** 最大可能换热量 Cmin·(Th,in − Tc,in)（kW） */
  maxHeat: number;
  hotOutlet: number;
  coldOutlet: number;
  /** 对数平均温差（K） */
  lmtd: number;
  /** Q / (UA·LMTD)，校验两种方法一致性，应为 1 */
  lmtdCheck: number;
  profile: HxPoint[];
  /** 逆流时热流体出口温度是否低于冷流体出口温度（温度交叉） */
  temperatureCross: boolean;
}

function validate(input: HxInput): void {
  const { hotInlet, hotCapacity, coldInlet, coldCapacity, ua, mode } = input;
  if (![hotInlet, hotCapacity, coldInlet, coldCapacity, ua].every((v) => Number.isFinite(v))) {
    throw new Error("input");
  }
  if (mode !== "counterflow" && mode !== "parallel") throw new Error("input");
  if (!(hotInlet > coldInlet && hotInlet <= 2000 && coldInlet >= -200)) throw new Error("input");
  if (!(hotCapacity > 0 && hotCapacity <= 1e6)) throw new Error("input");
  if (!(coldCapacity > 0 && coldCapacity <= 1e6)) throw new Error("input");
  if (!(ua > 0 && ua <= 1e6)) throw new Error("input");
}

/** 逆流换热器效能。 */
export function hxEffectivenessCounterflow(ntu: number, cr: number): number {
  if (!Number.isFinite(ntu) || !Number.isFinite(cr) || ntu < 0 || cr < 0 || cr > 1) throw new Error("input");
  if (ntu === 0) return 0;
  if (Math.abs(1 - cr) < 1e-9) return ntu / (1 + ntu);
  const e = Math.exp(-ntu * (1 - cr));
  return (1 - e) / (1 - cr * e);
}

/** 顺流换热器效能。 */
export function hxEffectivenessParallel(ntu: number, cr: number): number {
  if (!Number.isFinite(ntu) || !Number.isFinite(cr) || ntu < 0 || cr < 0 || cr > 1) throw new Error("input");
  if (ntu === 0) return 0;
  return (1 - Math.exp(-ntu * (1 + cr))) / (1 + cr);
}

function logMeanDelta(t1: number, t2: number): number {
  if (t1 <= 0 || t2 <= 0) throw new Error("input");
  if (Math.abs(t1 - t2) < 1e-9) return (t1 + t2) / 2;
  return (t1 - t2) / Math.log(t1 / t2);
}

/** 求解换热器效能、换热量、出口温度、LMTD 与温度剖面。 */
export function solveHeatExchanger(input: HxInput, profilePoints = 101): HxResult {
  validate(input);
  if (!Number.isInteger(profilePoints) || profilePoints < 21 || profilePoints > 1001) throw new Error("input");
  const { hotInlet, hotCapacity: ch, coldInlet, coldCapacity: cc, ua, mode } = input;
  const cMin = Math.min(ch, cc);
  const cMax = Math.max(ch, cc);
  const cr = cMin / cMax;
  const ntu = ua / cMin;
  const effectiveness =
    mode === "counterflow" ? hxEffectivenessCounterflow(ntu, cr) : hxEffectivenessParallel(ntu, cr);
  const maxHeat = cMin * (hotInlet - coldInlet);
  const heatDuty = effectiveness * maxHeat;
  const hotOutlet = hotInlet - heatDuty / ch;
  const coldOutlet = coldInlet + heatDuty / cc;

  const lmtd =
    mode === "counterflow"
      ? logMeanDelta(hotInlet - coldOutlet, hotOutlet - coldInlet)
      : logMeanDelta(hotInlet - coldInlet, hotOutlet - coldOutlet);

  const profile: HxPoint[] = [];
  for (let i = 0; i < profilePoints; i += 1) {
    const xi = i / (profilePoints - 1);
    const hot = hotInlet - (xi * heatDuty) / ch;
    const cold = mode === "counterflow" ? coldOutlet - (xi * heatDuty) / cc : coldInlet + (xi * heatDuty) / cc;
    profile.push({ xi, hot, cold, deltaT: hot - cold });
  }

  return {
    input: { ...input },
    cMin,
    cMax,
    cr,
    ntu,
    effectiveness,
    heatDuty,
    maxHeat,
    hotOutlet,
    coldOutlet,
    lmtd,
    lmtdCheck: heatDuty / (ua * lmtd),
    profile,
    temperatureCross: mode === "counterflow" && hotOutlet < coldOutlet,
  };
}

/** 给定 Cr 与 NTU 范围生成效能曲线（用于对比逆流与顺流）。 */
export function hxEffectivenessCurve(cr: number, maxNtu = 5, points = 101): {
  ntu: number;
  counterflow: number;
  parallel: number;
}[] {
  if (!Number.isFinite(cr) || cr < 0 || cr > 1) throw new Error("input");
  if (!(maxNtu > 0 && maxNtu <= 20)) throw new Error("input");
  if (!Number.isInteger(points) || points < 21 || points > 1001) throw new Error("input");
  const out: { ntu: number; counterflow: number; parallel: number }[] = [];
  for (let i = 0; i < points; i += 1) {
    const ntu = (maxNtu * i) / (points - 1);
    out.push({
      ntu,
      counterflow: hxEffectivenessCounterflow(ntu, cr),
      parallel: hxEffectivenessParallel(ntu, cr),
    });
  }
  return out;
}
