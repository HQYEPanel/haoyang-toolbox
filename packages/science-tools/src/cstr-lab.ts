/**
 * 连续搅拌釜反应器（CSTR）动态与稳态实验室（纯函数）：
 * - 一级不可逆放热反应 A → B，恒容恒流，Arrhenius 速率常数 k(T) = k0·exp(−Ea/(RT))；
 * - 物料衡算：dCA/dt = (CA0 − CA)/τ − k(T)·CA；
 * - 能量衡算：dT/dt = (T0 − T)/τ + (ΔH/ρCp)·k(T)·CA − h·(T − Tc)，ΔH 为释放的反应热（kJ/mol）；
 * - 稳态：CA = CA0/(1 + kτ)，代入能量衡算得到关于 T 的一元方程，扫描变号区间并用二分法求全部稳态；
 * - 动态：给定初始 (CA, T)，用 RK4 积分，给出温度、浓度与转化率随时间的变化；
 * - 操作图：单位体积放热速率 Qgen = ΔH·k·CA0/(1 + kτ) 与移热速率 Qrem = ρCp·[(T − T0)/τ + h·(T − Tc)] 的交点即稳态操作点。
 */

export const R_GAS = 8.314e-3;
export const CSTR_TEMP_MIN = 200;
export const CSTR_TEMP_MAX = 900;

export interface CstrInput {
  /** 平均停留时间 τ（min） */
  tau: number;
  /** 进料温度 T0（K） */
  t0: number;
  /** 进料浓度 CA0（mol/L） */
  ca0: number;
  /** 指前因子 k0（1/min） */
  k0: number;
  /** 活化能 Ea（kJ/mol） */
  ea: number;
  /** 反应热绝对值 ΔH（kJ/mol，正值为放热） */
  deltaH: number;
  /** 体积热容 ρCp（kJ/(L·K)） */
  rhoCp: number;
  /** 夹套冷却系数 UA/(VρCp)（1/min） */
  h: number;
  /** 冷却介质温度 Tc（K） */
  tc: number;
}

export interface CstrState {
  ca: number;
  temp: number;
}

export interface CstrSteady {
  temp: number;
  ca: number;
  conversion: number;
  /** 单位体积反应速率 k·CA（mol/(L·min)） */
  rate: number;
}

export interface CstrDerivative {
  dCa: number;
  dT: number;
  rate: number;
}

export interface CstrPoint {
  time: number;
  ca: number;
  temp: number;
  conversion: number;
}

export interface CstrSimulation {
  points: CstrPoint[];
  diverged: boolean;
  initial: CstrPoint;
  final: CstrPoint;
  maxTemp: number;
  minTemp: number;
}

export interface CstrOperatingCurves {
  temps: number[];
  heatGen: number[];
  heatRem: number[];
}

export const DEFAULT_CSTR: { input: CstrInput; initial: CstrState; tEnd: number } = {
  input: {
    tau: 10,
    t0: 350,
    ca0: 2,
    k0: 1e10,
    ea: 65,
    deltaH: 60,
    rhoCp: 4,
    h: 0.15,
    tc: 345,
  },
  initial: { ca: 1, temp: 340 },
  tEnd: 40,
};

function validateInput(input: CstrInput): void {
  const values = [
    input.tau,
    input.t0,
    input.ca0,
    input.k0,
    input.ea,
    input.deltaH,
    input.rhoCp,
    input.h,
    input.tc,
  ];
  if (values.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (!(input.tau >= 0.05 && input.tau <= 500)) throw new Error("input");
  if (!(input.t0 >= CSTR_TEMP_MIN && input.t0 <= CSTR_TEMP_MAX)) throw new Error("input");
  if (!(input.ca0 > 0 && input.ca0 <= 50)) throw new Error("input");
  if (!(input.k0 >= 1e-6 && input.k0 <= 1e24)) throw new Error("input");
  if (!(input.ea >= 1 && input.ea <= 300)) throw new Error("input");
  if (!(input.deltaH >= -300 && input.deltaH <= 500)) throw new Error("input");
  if (!(input.rhoCp >= 0.1 && input.rhoCp <= 200)) throw new Error("input");
  if (!(input.h >= 0 && input.h <= 100)) throw new Error("input");
  if (!(input.tc >= CSTR_TEMP_MIN && input.tc <= CSTR_TEMP_MAX)) throw new Error("input");
}

/** Arrhenius 速率常数 k(T)（1/min）。 */
export function cstrRateConstant(input: CstrInput, temp: number): number {
  if (!Number.isFinite(temp) || temp <= 0) throw new Error("input");
  const exponent = -input.ea / (R_GAS * temp);
  if (exponent < -700) return 0;
  const k = input.k0 * Math.exp(exponent);
  return Number.isFinite(k) ? k : 1e300;
}

/** 给定温度下由物料衡算得到的稳态浓度、转化率与能量残差。 */
export function steadyAtTemperature(
  input: CstrInput,
  temp: number,
): { ca: number; conversion: number; rate: number; residual: number } {
  validateInput(input);
  if (!Number.isFinite(temp) || temp <= 0) throw new Error("input");
  const k = cstrRateConstant(input, temp);
  const ca = input.ca0 / (1 + input.tau * k);
  const rate = k * ca;
  const conversion = 1 - ca / input.ca0;
  const heatGen = (input.deltaH / input.rhoCp) * rate;
  const residual = (input.t0 - temp) / input.tau + heatGen - input.h * (temp - input.tc);
  return { ca, conversion, rate, residual };
}

/** CSTR 动态方程右端项。 */
export function cstrDerivative(input: CstrInput, state: CstrState): CstrDerivative {
  validateInput(input);
  const { ca, temp } = state;
  const k = cstrRateConstant(input, temp);
  const rate = k * Math.max(0, ca);
  const dCa = (input.ca0 - ca) / input.tau - rate;
  const dT = (input.t0 - temp) / input.tau + (input.deltaH / input.rhoCp) * rate - input.h * (temp - input.tc);
  return { dCa, dT, rate };
}

/** 扫描温度区间并求全部稳态点（按温度升序）。 */
export function findSteadyStates(input: CstrInput): CstrSteady[] {
  validateInput(input);
  const lo = CSTR_TEMP_MIN;
  const hi = CSTR_TEMP_MAX;
  const segments = 1400;
  const step = (hi - lo) / segments;
  const roots: number[] = [];
  let prevT = lo;
  let prevF = steadyAtTemperature(input, lo).residual;
  for (let i = 1; i <= segments; i += 1) {
    const curT = lo + i * step;
    const curF = steadyAtTemperature(input, curT).residual;
    if (Number.isFinite(prevF) && Number.isFinite(curF)) {
      if (prevF === 0) roots.push(prevT);
      else if (curF === 0 || prevF * curF < 0) {
        let a = prevT;
        let b = curT;
        let fa = prevF;
        for (let iter = 0; iter < 90; iter += 1) {
          const mid = (a + b) / 2;
          const fm = steadyAtTemperature(input, mid).residual;
          if (fm === 0 || b - a < 1e-9) {
            a = mid;
            b = mid;
            break;
          }
          if (fa * fm <= 0) {
            b = mid;
          } else {
            a = mid;
            fa = fm;
          }
        }
        roots.push((a + b) / 2);
      }
    }
    prevT = curT;
    prevF = curF;
  }
  const unique: number[] = [];
  for (const root of roots.sort((a, b) => a - b)) {
    if (unique.length === 0 || Math.abs(root - unique[unique.length - 1]!) > 1e-5) unique.push(root);
  }
  return unique.map((temp) => {
    const s = steadyAtTemperature(input, temp);
    return { temp, ca: s.ca, conversion: s.conversion, rate: s.rate };
  });
}

/** 放热速率与移热速率曲线（单位体积，kJ/(L·min)），用于操作图；可指定温度范围。 */
export function operatingCurves(
  input: CstrInput,
  points = 241,
  tempMin?: number,
  tempMax?: number,
): CstrOperatingCurves {
  validateInput(input);
  if (!Number.isInteger(points) || points < 41 || points > 2001) throw new Error("input");
  let lo: number;
  let hi: number;
  if (tempMin !== undefined || tempMax !== undefined) {
    if (tempMin === undefined || tempMax === undefined) throw new Error("input");
    if (!Number.isFinite(tempMin) || !Number.isFinite(tempMax)) throw new Error("input");
    if (tempMin < CSTR_TEMP_MIN || tempMax > CSTR_TEMP_MAX || !(tempMin < tempMax)) throw new Error("input");
    lo = tempMin;
    hi = tempMax;
  } else {
    lo = Math.max(CSTR_TEMP_MIN, Math.min(input.t0, input.tc) - 60);
    hi = Math.min(CSTR_TEMP_MAX, Math.max(input.t0, input.tc) + 220);
  }
  const temps: number[] = [];
  const heatGen: number[] = [];
  const heatRem: number[] = [];
  for (let i = 0; i < points; i += 1) {
    const temp = lo + ((hi - lo) * i) / (points - 1);
    const s = steadyAtTemperature(input, temp);
    temps.push(temp);
    heatGen.push(input.deltaH * s.rate);
    heatRem.push(input.rhoCp * ((temp - input.t0) / input.tau + input.h * (temp - input.tc)));
  }
  return { temps, heatGen, heatRem };
}

/** RK4 积分 CSTR 动态，返回下采样后的时间序列。 */
export function simulateCstr(
  input: CstrInput,
  initial: CstrState,
  tEnd = 40,
  maxPoints = 241,
): CstrSimulation {
  validateInput(input);
  if (!Number.isFinite(initial.ca) || !Number.isFinite(initial.temp)) throw new Error("input");
  if (!(initial.ca >= 0 && initial.ca <= 50)) throw new Error("input");
  if (!(initial.temp >= CSTR_TEMP_MIN && initial.temp <= CSTR_TEMP_MAX)) throw new Error("input");
  if (!Number.isFinite(tEnd) || tEnd < 0.1 || tEnd > 600) throw new Error("input");
  if (!Number.isInteger(maxPoints) || maxPoints < 21 || maxPoints > 2000) throw new Error("input");

  const steps = Math.min(30000, Math.max(1200, Math.ceil(tEnd / 0.01)));
  const dt = tEnd / steps;
  const deriv = (ca: number, temp: number): CstrDerivative => {
    const k = cstrRateConstant(input, temp);
    const rate = k * Math.max(0, ca);
    const dCa = (input.ca0 - ca) / input.tau - rate;
    const dT =
      (input.t0 - temp) / input.tau +
      (input.deltaH / input.rhoCp) * rate -
      input.h * (temp - input.tc);
    return { dCa, dT, rate };
  };

  let ca = initial.ca;
  let temp = initial.temp;
  const sampleEvery = Math.max(1, Math.floor(steps / maxPoints));
  const toPoint = (time: number): CstrPoint => ({
    time,
    ca,
    temp,
    conversion: 1 - ca / input.ca0,
  });
  const points: CstrPoint[] = [toPoint(0)];
  let diverged = false;
  let maxTemp = temp;
  let minTemp = temp;

  for (let i = 0; i < steps; i += 1) {
    const k1 = deriv(ca, temp);
    const s2 = { ca: ca + (dt / 2) * k1.dCa, temp: temp + (dt / 2) * k1.dT };
    const k2 = deriv(s2.ca, s2.temp);
    const s3 = { ca: ca + (dt / 2) * k2.dCa, temp: temp + (dt / 2) * k2.dT };
    const k3 = deriv(s3.ca, s3.temp);
    const s4 = { ca: ca + dt * k3.dCa, temp: temp + dt * k3.dT };
    const k4 = deriv(s4.ca, s4.temp);
    ca += (dt / 6) * (k1.dCa + 2 * k2.dCa + 2 * k3.dCa + k4.dCa);
    temp += (dt / 6) * (k1.dT + 2 * k2.dT + 2 * k3.dT + k4.dT);
    if (
      !Number.isFinite(ca) ||
      !Number.isFinite(temp) ||
      temp > 1800 ||
      temp < 80 ||
      ca < -0.05 ||
      ca > input.ca0 * 3
    ) {
      diverged = true;
      break;
    }
    maxTemp = Math.max(maxTemp, temp);
    minTemp = Math.min(minTemp, temp);
    if ((i + 1) % sampleEvery === 0 || i === steps - 1) {
      points.push(toPoint((i + 1) * dt));
    }
  }

  const initialPoint: CstrPoint = {
    time: 0,
    ca: initial.ca,
    temp: initial.temp,
    conversion: 1 - initial.ca / input.ca0,
  };
  return {
    points,
    diverged,
    initial: initialPoint,
    final: points[points.length - 1]!,
    maxTemp,
    minTemp,
  };
}
