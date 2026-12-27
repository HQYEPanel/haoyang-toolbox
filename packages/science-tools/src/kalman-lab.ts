/**
 * 一维卡尔曼滤波实验室：恒速模型（状态 = 位置、速度，已知加速度输入），
 * 对含高斯测量噪声的位置序列做递推预测—更新，输出位置/速度估计、卡尔曼增益、
 * 位置标准差、新息平方（NIS）与稳态增益，并对比滤波前后 RMSE。
 */

export interface KalmanInput {
  /** 初始真实位置 p0（m） */
  p0M: number;
  /** 初始真实速度 v0（m/s） */
  v0Ms: number;
  /** 已知加速度 a（m/s²） */
  accelMs2: number;
  /** 采样步长 dt（s） */
  dtS: number;
  /** 采样步数（不含初始时刻，10–300 整数） */
  steps: number;
  /** 过程噪声加速度标准差 q（m/s²） */
  processStdM: number;
  /** 位置测量噪声标准差 r（m） */
  measStdM: number;
  /** 随机种子（整数） */
  seed: number;
}

export interface KalmanPoint {
  step: number;
  tS: number;
  truePosM: number;
  measPosM: number;
  estPosM: number;
  estVelMs: number;
  trueVelMs: number;
  /** 位置卡尔曼增益 K0 */
  gainPos: number;
  /** 更新后位置标准差 √P00（m） */
  stdPosM: number;
  /** 归一化新息平方 y²/S */
  nis: number;
}

export interface KalmanResult {
  input: KalmanInput;
  points: KalmanPoint[];
  rmseMeasM: number;
  rmseEstM: number;
  rmseVelMs: number;
  improvementPct: number;
  avgNis: number;
  finalGainPos: number;
  finalStdPosM: number;
  steadyGainPos: number;
  steadyStdPosM: number;
  finalPosM: number;
  finalVelMs: number;
  sampleCount: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validateKalman(input: KalmanInput): void {
  const nums = [
    input.p0M,
    input.v0Ms,
    input.accelMs2,
    input.dtS,
    input.steps,
    input.processStdM,
    input.measStdM,
    input.seed,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.p0M < -1000 || input.p0M > 1000) throw new Error("input");
  if (input.v0Ms < -100 || input.v0Ms > 100) throw new Error("input");
  if (input.accelMs2 < -20 || input.accelMs2 > 20) throw new Error("input");
  if (input.dtS < 0.1 || input.dtS > 5) throw new Error("input");
  if (!Number.isInteger(input.steps) || input.steps < 10 || input.steps > 300) throw new Error("input");
  if (input.processStdM < 0.01 || input.processStdM > 20) throw new Error("input");
  if (input.measStdM < 0.05 || input.measStdM > 50) throw new Error("input");
  if (!Number.isInteger(input.seed) || input.seed < 1 || input.seed > 1e6) throw new Error("input");
}

/** 运行一维恒速模型卡尔曼滤波并返回误差统计。 */
export function solveKalman(input: KalmanInput): KalmanResult {
  validateKalman(input);
  const dt = input.dtS;
  const q = input.processStdM;
  const R = input.measStdM * input.measStdM;
  const rand = mulberry32(input.seed);
  const gauss = (): number => {
    const u1 = Math.max(rand(), 1e-12);
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  const q00 = (q * q * Math.pow(dt, 4)) / 4;
  const q01 = (q * q * Math.pow(dt, 3)) / 2;
  const q11 = q * q * dt * dt;

  // 初始估计取首次量测位置、零速度猜测；P0 = diag(r², 10²)
  const points: KalmanPoint[] = [];
  let p00 = R;
  let p01 = 0;
  let p11 = 100;
  let estPos = 0;
  let estVel = 0;
  const total = input.steps + 1;
  const measValues: number[] = [];
  const trueValues: number[] = [];
  let sumMeasSq = 0;
  let sumEstSq = 0;
  let sumVelSq = 0;
  let sumNis = 0;

  for (let k = 0; k < total; k += 1) {
    const t = k * dt;
    const truePos = input.p0M + input.v0Ms * t + 0.5 * input.accelMs2 * t * t;
    const trueVel = input.v0Ms + input.accelMs2 * t;
    const z = truePos + input.measStdM * gauss();
    if (k === 0) {
      estPos = z;
      estVel = 0;
    }
    const y = z - estPos;
    const S = p00 + R;
    const k0 = p00 / S;
    const k1 = p01 / S;
    estPos += k0 * y;
    estVel += k1 * y;
    const n00 = p00 - k0 * p00;
    const n01 = p01 - k0 * p01;
    const n11 = p11 - k1 * p01;
    p00 = n00;
    p01 = n01;
    p11 = n11;
    const nis = (y * y) / S;
    points.push({
      step: k,
      tS: t,
      truePosM: truePos,
      measPosM: z,
      estPosM: estPos,
      estVelMs: estVel,
      trueVelMs: trueVel,
      gainPos: k0,
      stdPosM: Math.sqrt(Math.max(0, p00)),
      nis,
    });
    measValues.push(z);
    trueValues.push(truePos);
    sumMeasSq += (z - truePos) ** 2;
    sumEstSq += (estPos - truePos) ** 2;
    sumVelSq += (estVel - trueVel) ** 2;
    sumNis += nis;

    if (k < input.steps) {
      const nextPos = estPos + estVel * dt + 0.5 * input.accelMs2 * dt * dt;
      const nextVel = estVel + input.accelMs2 * dt;
      const fp00 = p00 + 2 * dt * p01 + dt * dt * p11;
      const fp01 = p01 + dt * p11;
      const fp11 = p11;
      p00 = fp00 + q00;
      p01 = fp01 + q01;
      p11 = fp11 + q11;
      estPos = nextPos;
      estVel = nextVel;
    }
  }

  // 稳态：仅迭代协方差
  let s00 = R;
  let s01 = 0;
  let s11 = 100;
  let steadyGain = 0.5;
  for (let i = 0; i < 500; i += 1) {
    const fp00 = s00 + 2 * dt * s01 + dt * dt * s11 + q00;
    const fp01 = s01 + dt * s11 + q01;
    const fp11 = s11 + q11;
    const S = fp00 + R;
    const k0 = fp00 / S;
    const k1 = fp01 / S;
    s00 = fp00 - k0 * fp00;
    s01 = fp01 - k0 * fp01;
    s11 = fp11 - k1 * fp01;
    steadyGain = k0;
  }

  const rmseMeas = Math.sqrt(sumMeasSq / total);
  const rmseEst = Math.sqrt(sumEstSq / total);
  const rmseVel = Math.sqrt(sumVelSq / total);
  const last = points[points.length - 1]!;
  return {
    input,
    points,
    rmseMeasM: rmseMeas,
    rmseEstM: rmseEst,
    rmseVelMs: rmseVel,
    improvementPct: rmseMeas > 0 ? ((rmseMeas - rmseEst) / rmseMeas) * 100 : 0,
    avgNis: sumNis / total,
    finalGainPos: last.gainPos,
    finalStdPosM: last.stdPosM,
    steadyGainPos: steadyGain,
    steadyStdPosM: Math.sqrt(Math.max(0, s00)),
    finalPosM: last.estPosM,
    finalVelMs: last.estVelMs,
    sampleCount: total,
  };
}

export { mulberry32 as kalmanPrng };
