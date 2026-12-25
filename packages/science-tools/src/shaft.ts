/** 轴功率、扭矩与转速换算（纯函数）：P(kW) = T(N·m)·2πn/60 / 1000。 */

/** 1 公制马力对应的千瓦数 */
export const KW_PER_METRIC_HP = 0.73549875;
/** 由 N·m 与 rpm 换算 kW 的系数 1000·60/(2π) */
export const TORQUE_POWER_FACTOR = 9549.29658551372;

export interface ShaftPowerResult {
  /** 功率（kW） */
  powerKw: number;
  /** 功率（公制马力 hp） */
  powerHp: number;
  /** 扭矩（N·m） */
  torqueNm: number;
}

/** 由扭矩（N·m）与转速（rpm）求轴功率；扭矩须 ≥ 0、转速须 > 0，参数非法抛 "input"。 */
export function powerFromTorque(torqueNm: number, speedRpm: number): ShaftPowerResult {
  if (!Number.isFinite(torqueNm) || !Number.isFinite(speedRpm) || torqueNm < 0 || speedRpm <= 0) throw new Error("input");
  const powerKw = (torqueNm * 2 * Math.PI * speedRpm) / 60000;
  const powerHp = powerKw / KW_PER_METRIC_HP;
  if (!Number.isFinite(powerKw) || !Number.isFinite(powerHp)) throw new Error("input");
  return { powerKw, powerHp, torqueNm };
}

/** 由功率（kW）与转速（rpm）求扭矩 T = 9549.2966·P/n；功率须 ≥ 0、转速须 > 0，参数非法抛 "input"。 */
export function torqueFromPower(powerKw: number, speedRpm: number): ShaftPowerResult {
  if (!Number.isFinite(powerKw) || !Number.isFinite(speedRpm) || powerKw < 0 || speedRpm <= 0) throw new Error("input");
  const torqueNm = (TORQUE_POWER_FACTOR * powerKw) / speedRpm;
  const powerHp = powerKw / KW_PER_METRIC_HP;
  if (!Number.isFinite(torqueNm) || !Number.isFinite(powerHp)) throw new Error("input");
  return { powerKw, powerHp, torqueNm };
}
