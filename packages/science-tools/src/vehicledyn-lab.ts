/**
 * 二自由度车辆操纵动力学（线性自行车模型）实验室。
 * 状态取质心侧偏速度 v 与横摆角速度 r：
 * m(v' + u r) = Cf(δ − (v + a r)/u) + Cr(−(v − b r)/u)
 * Iz r' = a Cf(δ − (v + a r)/u) − b Cr(−(v − b r)/u)
 * 由状态矩阵 A 的特征值给出自然频率、阻尼比与稳定性，
 * 由稳态解给出横摆角速度增益、稳态转弯半径、质心侧偏角与侧向加速度，
 * 并按不足转向系数 K 给出特征车速或临界车速；以 RK4 求前轮阶跃转角响应。
 */

export type SteeringType = "understeer" | "neutral" | "oversteer";

export interface VehicleInput {
  /** 整车质量 m（kg） */
  massKg: number;
  /** 绕质心转动惯量 Iz（kg·m²） */
  izKgM2: number;
  /** 质心至前轴距离 a（m） */
  aM: number;
  /** 质心至后轴距离 b（m） */
  bM: number;
  /** 前轴等效侧偏刚度 Cf（N/rad） */
  cfNrad: number;
  /** 后轴等效侧偏刚度 Cr（N/rad） */
  crNrad: number;
  /** 纵向车速 u（m/s） */
  speedMs: number;
  /** 前轮阶跃转角 δ（deg） */
  steerDeg: number;
  /** 仿真时长（s） */
  durationS: number;
}

export interface VehicleSample {
  t: number;
  v: number;
  r: number;
}

export interface VehicleResult {
  input: VehicleInput;
  samples: VehicleSample[];
  deltaRad: number;
  traceA: number;
  detA: number;
  omegaN: number | null;
  zeta: number | null;
  stable: boolean;
  understeerK: number;
  steeringType: SteeringType;
  characteristicSpeedMs: number | null;
  criticalSpeedMs: number | null;
  yawRateSs: number;
  yawGainSs: number;
  betaDegSs: number;
  radiusSs: number;
  lateralAccSs: number;
  peakYawRate: number;
  overshootPct: number;
  riseTimeS: number | null;
  settleTimeS: number | null;
}

export interface VehicleGainPoint {
  speedMs: number;
  yawGain: number;
  stable: boolean;
}

export function solveVehicle(input: VehicleInput): VehicleResult {
  const {
    massKg, izKgM2, aM, bM, cfNrad, crNrad, speedMs, steerDeg, durationS,
  } = input;
  const vals = [massKg, izKgM2, aM, bM, cfNrad, crNrad, speedMs, steerDeg, durationS];
  if (vals.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (massKg < 500 || massKg > 10000) throw new Error("input");
  if (izKgM2 < 300 || izKgM2 > 100000) throw new Error("input");
  if (aM < 0.5 || aM > 5 || bM < 0.5 || bM > 5) throw new Error("input");
  if (cfNrad < 1000 || cfNrad > 500000 || crNrad < 1000 || crNrad > 500000) throw new Error("input");
  if (speedMs < 2 || speedMs > 60) throw new Error("input");
  if (Math.abs(steerDeg) > 30 || steerDeg === 0) throw new Error("input");
  if (durationS < 1 || durationS > 30) throw new Error("input");

  const L = aM + bM;
  const u = speedMs;
  const m = massKg;
  const iz = izKgM2;
  const cf = cfNrad;
  const cr = crNrad;
  const deltaRad = (steerDeg * Math.PI) / 180;

  const a11 = -(cf + cr) / (m * u);
  const a12 = (bM * cr - aM * cf) / (m * u) - u;
  const a21 = (bM * cr - aM * cf) / (iz * u);
  const a22 = -(aM * aM * cf + bM * bM * cr) / (iz * u);
  const b1 = cf / m;
  const b2 = (aM * cf) / iz;

  const traceA = a11 + a22;
  const detA = a11 * a22 - a12 * a21;
  const stable = detA > 0 && traceA < 0;
  const omegaN = detA > 0 ? Math.sqrt(detA) : null;
  const zeta = omegaN !== null ? -traceA / (2 * omegaN) : null;

  const understeerK = (m / L) * (aM / cr - bM / cf);
  const steeringType: SteeringType = understeerK > 1e-6 ? "understeer" : understeerK < -1e-6 ? "oversteer" : "neutral";
  const characteristicSpeedMs = understeerK > 1e-9 ? Math.sqrt(L / understeerK) : null;
  const criticalSpeedMs = understeerK < -1e-9 ? Math.sqrt(-L / understeerK) : null;

  // 稳态：A x + B δ = 0
  const vSs = (-(a22 * b1 - a12 * b2) * deltaRad) / detA;
  const rSs = (-(-a21 * b1 + a11 * b2) * deltaRad) / detA;
  const yawGainSs = rSs / deltaRad;
  const betaDegSs = (Math.atan(vSs / u) * 180) / Math.PI;
  const radiusSs = Math.abs(u / rSs);
  const lateralAccSs = u * rSs;

  const deriv = (v: number, r: number): [number, number] => [
    a11 * v + a12 * r + b1 * deltaRad,
    a21 * v + a22 * r + b2 * deltaRad,
  ];
  const steps = 1200;
  const dt = durationS / steps;
  const stride = 8;
  let v = 0;
  let r = 0;
  const samples: VehicleSample[] = [{ t: 0, v, r }];
  for (let i = 0; i < steps; i += 1) {
    const k1 = deriv(v, r);
    const k2 = deriv(v + (dt / 2) * k1[0], r + (dt / 2) * k1[1]);
    const k3 = deriv(v + (dt / 2) * k2[0], r + (dt / 2) * k2[1]);
    const k4 = deriv(v + dt * k3[0], r + dt * k3[1]);
    v += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    r += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    if ((i + 1) % stride === 0 || i === steps - 1) {
      samples.push({ t: (i + 1) * dt, v, r });
    }
  }

  // 峰值取响应主方向的极值：负转角时 r 为负，需按绝对值比较并保留符号
  const peakYawRate = samples.reduce((best, s) => (Math.abs(s.r) > Math.abs(best) ? s.r : best), 0);
  const targetAbs = Math.abs(rSs);
  const overshootPct =
    stable && targetAbs > 1e-9
      ? Math.max(0, ((Math.abs(peakYawRate) - targetAbs) / targetAbs) * 100)
      : 0;
  let riseTimeS: number | null = null;
  let settleTimeS: number | null = null;
  if (stable && targetAbs > 1e-9) {
    const firstLo = samples.find((s) => Math.abs(s.r) >= 0.1 * targetAbs);
    const firstHi = samples.find((s) => Math.abs(s.r) >= 0.9 * targetAbs);
    if (firstLo && firstHi) riseTimeS = Math.max(0, firstHi.t - firstLo.t);
    // 2% 相对偏差带用 |rSs| 作基准，正负转角对称；末点仍在带外视为未收敛
    let lastOutIdx = -1;
    for (let i = 0; i < samples.length; i += 1) {
      if (Math.abs(samples[i]!.r - rSs) > 0.02 * targetAbs) lastOutIdx = i;
    }
    if (lastOutIdx < 0) settleTimeS = 0;
    else if (lastOutIdx === samples.length - 1) settleTimeS = null;
    else settleTimeS = samples[lastOutIdx]!.t;
  }

  return {
    input,
    samples,
    deltaRad,
    traceA,
    detA,
    omegaN,
    zeta,
    stable,
    understeerK,
    steeringType,
    characteristicSpeedMs,
    criticalSpeedMs,
    yawRateSs: rSs,
    yawGainSs,
    betaDegSs,
    radiusSs,
    lateralAccSs,
    peakYawRate,
    overshootPct,
    riseTimeS,
    settleTimeS,
  };
}

export function vehicleGainSweep(input: VehicleInput, steps = 40): VehicleGainPoint[] {
  const uMin = 2;
  // 输入车速上限为 60 m/s，扫描上限取 90 m/s 的 1.5 倍以覆盖特征/临界车速
  const uMax = 90;
  const out: VehicleGainPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const u = uMin + ((uMax - uMin) * i) / steps;
    const a11 = -(input.cfNrad + input.crNrad) / (input.massKg * u);
    const a12 = (input.bM * input.crNrad - input.aM * input.cfNrad) / (input.massKg * u) - u;
    const a21 = (input.bM * input.crNrad - input.aM * input.cfNrad) / (input.izKgM2 * u);
    const a22 = -(input.aM * input.aM * input.cfNrad + input.bM * input.bM * input.crNrad) / (input.izKgM2 * u);
    const b1 = input.cfNrad / input.massKg;
    const b2 = (input.aM * input.cfNrad) / input.izKgM2;
    const detA = a11 * a22 - a12 * a21;
    const traceA = a11 + a22;
    const stable = detA > 0 && traceA < 0;
    const yawGain = Math.abs(detA) > 1e-12 ? (-(-a21 * b1 + a11 * b2)) / detA : NaN;
    out.push({ speedMs: u, yawGain, stable });
  }
  return out;
}
