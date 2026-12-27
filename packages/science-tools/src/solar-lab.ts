/**
 * 光伏电池单二极管模型实验室：由光生电流、二极管理想因子、串联/并联电阻与温度求解 I–V、P–V 特性。
 * I = Iph − I0·[exp((V + I·Rs)/Vt) − 1] − (V + I·Rs)/Rsh，Vt = Ns·n·k·T/q（整块组件）。
 */

const K_B = 1.380649e-23;
const Q_E = 1.602176634e-19;
const T_REF = 298.15;
const EG_EV = 1.121;
const ALPHA_ISC = 4.5e-4;
const EXP_LIMIT = 700;

export interface SolarInput {
  /** 辐照度 G（W/m²），50–1500 */
  irradiance: number;
  /** 电池温度（°C），-20–80 */
  cellTempC: number;
  /** 串联电池片数 Ns */
  cells: number;
  /** 二极管理想因子 n（1–2） */
  ideality: number;
  /** 标准条件下光生电流 Iph（A） */
  iPhRef: number;
  /** 标准条件下反向饱和电流 I0（A） */
  i0Ref: number;
  /** 串联电阻 Rs（Ω） */
  rs: number;
  /** 并联电阻 Rsh（Ω） */
  rsh: number;
}

export interface SolarPoint {
  voltage: number;
  current: number;
  power: number;
}

export interface SolarResult {
  thermalVoltage: number;
  iPh: number;
  i0: number;
  isc: number;
  voc: number;
  vmp: number;
  imp: number;
  pmax: number;
  fillFactor: number;
  curve: SolarPoint[];
}

function validate(input: SolarInput): void {
  const { irradiance, cellTempC, cells, ideality, iPhRef, i0Ref, rs, rsh } = input;
  for (const v of [irradiance, cellTempC, cells, ideality, iPhRef, i0Ref, rs, rsh]) {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("input");
  }
  if (irradiance < 50 || irradiance > 1500) throw new Error("input");
  if (cellTempC < -20 || cellTempC > 80) throw new Error("input");
  if (!Number.isInteger(cells) || cells < 1 || cells > 200) throw new Error("input");
  if (ideality < 1 || ideality > 2) throw new Error("input");
  if (iPhRef < 0.5 || iPhRef > 20) throw new Error("input");
  if (i0Ref < 1e-18 || i0Ref > 1e-4) throw new Error("input");
  if (rs < 1e-4 || rs > 5) throw new Error("input");
  if (rsh < 10 || rsh > 1e5) throw new Error("input");
}

export function solveSolar(input: SolarInput, points = 201): SolarResult {
  validate(input);
  if (!Number.isInteger(points) || points < 41 || points > 2001) throw new Error("input");
  const { irradiance, cellTempC, cells, ideality, iPhRef, i0Ref, rs, rsh } = input;
  const tempK = cellTempC + 273.15;
  const thermalVoltage = (cells * ideality * K_B * tempK) / Q_E;
  const iPh = iPhRef * (irradiance / 1000) * (1 + ALPHA_ISC * (cellTempC - 25));
  const i0 =
    i0Ref * Math.pow(tempK / T_REF, 3) * Math.exp(((EG_EV * Q_E) / (ideality * K_B)) * (1 / T_REF - 1 / tempK));
  if (!Number.isFinite(i0) || !(i0 > 0) || !(thermalVoltage > 0)) throw new Error("input");

  const residual = (v: number, cur: number): number => {
    const arg = (v + cur * rs) / thermalVoltage;
    const diode = arg > EXP_LIMIT ? Math.exp(EXP_LIMIT) : Math.exp(arg) - 1;
    return iPh - i0 * diode - (v + cur * rs) / rsh - cur;
  };

  const currentAt = (v: number): number => {
    const f0 = residual(v, 0);
    if (f0 <= 0) return 0;
    let lo = 0;
    let hi = iPh;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (residual(v, mid) > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };

  const isc = currentAt(0);
  // 开路电压：I = 0 时求解 V
  const vGuess = Math.max(0.1, thermalVoltage * Math.log(iPh / i0 + 1) + 2 * iPh * rs);
  if (!Number.isFinite(vGuess) || vGuess > 1e6) throw new Error("input");
  let lo = 0;
  let hi = vGuess;
  for (let i = 0; i < 100; i += 1) {
    const mid = (lo + hi) / 2;
    if (residual(mid, 0) > 0) lo = mid;
    else hi = mid;
  }
  const voc = (lo + hi) / 2;
  if (!(voc > 0) || !(isc > 0)) throw new Error("input");

  const powerAt = (v: number): number => v * currentAt(v);
  const curve: SolarPoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const voltage = (voc * i) / (points - 1);
    const current = currentAt(voltage);
    curve.push({ voltage, current, power: voltage * current });
  }
  let bestIdx = 0;
  for (let i = 1; i < curve.length; i += 1) {
    if (curve[i]!.power > curve[bestIdx]!.power) bestIdx = i;
  }
  let a = curve[Math.max(0, bestIdx - 1)]!.voltage;
  let b = curve[Math.min(curve.length - 1, bestIdx + 1)]!.voltage;
  for (let i = 0; i < 90; i += 1) {
    const m1 = (2 * a + b) / 3;
    const m2 = (a + 2 * b) / 3;
    if (powerAt(m1) < powerAt(m2)) a = m1;
    else b = m2;
  }
  const vmp = (a + b) / 2;
  const imp = currentAt(vmp);
  const pmax = vmp * imp;
  const fillFactor = pmax / (voc * isc);
  if (![vmp, imp, pmax, fillFactor].every((v) => Number.isFinite(v))) throw new Error("input");
  return {
    thermalVoltage,
    iPh,
    i0,
    isc,
    voc,
    vmp,
    imp,
    pmax,
    fillFactor,
    curve,
  };
}
