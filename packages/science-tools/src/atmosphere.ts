/** 国际标准大气对流层（ISA 0–11 km，纯函数）：线性温度递减、气压幂律、密度与声速。 */

export const ISA = {
  seaLevelTempK: 288.15,
  seaLevelPressurePa: 101325,
  /** 温度递减率（K/m） */
  lapseRate: 0.0065,
  /** 干空气气体常数（J·kg⁻¹·K⁻¹） */
  gasConstant: 287.05287,
  /** 标准重力加速度（m/s²） */
  gravity: 9.80665,
  /** 空气绝热指数 */
  gamma: 1.4,
  /** 对流层顶高度（m） */
  maxAltitudeM: 11000,
} as const;

export interface AtmosphereState {
  altitudeM: number;
  temperatureK: number;
  temperatureC: number;
  pressurePa: number;
  /** 气压与海平面气压之比 */
  pressureRatio: number;
  densityKgM3: number;
  soundSpeedMS: number;
}

/** 0–11000 m 标准大气状态；超出范围或非有限数抛 "range"。 */
export function isaTroposphere(altitudeM: number): AtmosphereState {
  if (!Number.isFinite(altitudeM) || altitudeM < 0 || altitudeM > ISA.maxAltitudeM) throw new Error("range");
  const temperatureK = ISA.seaLevelTempK - ISA.lapseRate * altitudeM;
  const pressurePa =
    ISA.seaLevelPressurePa *
    Math.pow(temperatureK / ISA.seaLevelTempK, ISA.gravity / (ISA.lapseRate * ISA.gasConstant));
  const densityKgM3 = pressurePa / (ISA.gasConstant * temperatureK);
  const soundSpeedMS = Math.sqrt(ISA.gamma * ISA.gasConstant * temperatureK);
  return {
    altitudeM,
    temperatureK,
    temperatureC: temperatureK - 273.15,
    pressurePa,
    pressureRatio: pressurePa / ISA.seaLevelPressurePa,
    densityKgM3,
    soundSpeedMS,
  };
}
