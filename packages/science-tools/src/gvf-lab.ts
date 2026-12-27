/**
 * 明渠渐变流水面线实验室：矩形/梯形断面 Manning 正常水深与临界水深、
 * 底坡分类、M/S/C 型水面线判别，以及 RK4 直接积分 dy/dx = (S0 − Sf)/(1 − Fr²) 的壅水/降水曲线。
 */

export const GVF_SHAPES = ["rect", "trap"] as const;
export type GvfShape = (typeof GVF_SHAPES)[number];
export const GVF_DIRECTIONS = ["upstream", "downstream"] as const;
export type GvfDirection = (typeof GVF_DIRECTIONS)[number];

export interface GvfInput {
  shape: GvfShape;
  /** 渠底宽度 b（m） */
  bottomWidthM: number;
  /** 边坡系数 z（H:V，矩形为 0，梯形 0.1–5） */
  sideSlope: number;
  /** Manning 糙率 n */
  manningN: number;
  /** 渠底纵坡 S0 */
  bedSlope: number;
  /** 流量 Q（m³/s） */
  discharge: number;
  /** 控制断面水深（m） */
  controlDepthM: number;
  /** 积分方向：以控制断面为起点向上游或下游 */
  direction: GvfDirection;
  /** 积分长度（m） */
  lengthM: number;
}

export interface GvfPoint {
  xM: number;
  bedElevM: number;
  depthM: number;
  wseM: number;
  areaM2: number;
  velocityMs: number;
  fr: number;
}

export interface GvfResult {
  shape: GvfShape;
  bottomWidthM: number;
  sideSlope: number;
  manningN: number;
  bedSlope: number;
  discharge: number;
  controlDepthM: number;
  direction: GvfDirection;
  lengthM: number;
  normalDepthM: number;
  criticalDepthM: number;
  criticalEnergyM: number;
  slopeClass: "mild" | "steep" | "critical";
  profileType: string;
  controlFr: number;
  controlVelocityMs: number;
  controlAreaM2: number;
  controlEnergyM: number;
  points: GvfPoint[];
  /** 实际积分长度（提前到达临界流时小于 lengthM） */
  actualLengthM: number;
  approachedCritical: boolean;
  stopped: boolean;
  bedDropM: number;
  specificEnergyCurve: { depthM: number; energyM: number }[];
  maxDepthM: number;
  minDepthM: number;
}

const G0 = 9.81;

function validateInput(input: GvfInput): void {
  if (!GVF_SHAPES.includes(input.shape)) throw new Error("input");
  if (!GVF_DIRECTIONS.includes(input.direction)) throw new Error("input");
  const nums = [
    input.bottomWidthM,
    input.sideSlope,
    input.manningN,
    input.bedSlope,
    input.discharge,
    input.controlDepthM,
    input.lengthM,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.bottomWidthM < 0.1 || input.bottomWidthM > 200) throw new Error("input");
  if (input.sideSlope < 0 || input.sideSlope > 5) throw new Error("input");
  if (input.shape === "trap" && input.sideSlope <= 0) throw new Error("input");
  if (input.manningN < 0.008 || input.manningN > 0.15) throw new Error("input");
  if (input.bedSlope < 0.00005 || input.bedSlope > 0.1) throw new Error("input");
  if (input.discharge < 0.05 || input.discharge > 5000) throw new Error("input");
  if (input.controlDepthM < 0.02 || input.controlDepthM > 50) throw new Error("input");
  if (input.lengthM < 5 || input.lengthM > 20000) throw new Error("input");
}

interface Section {
  area: number;
  top: number;
  perimeter: number;
  radius: number;
}

function section(y: number, b: number, z: number): Section {
  const area = y * (b + z * y);
  const top = b + 2 * z * y;
  const perimeter = b + 2 * y * Math.sqrt(1 + z * z);
  return { area, top, perimeter, radius: area / perimeter };
}

function froudeSq(y: number, b: number, z: number, q: number): number {
  const s = section(y, b, z);
  return (q * q * s.top) / (G0 * Math.pow(s.area, 3));
}

function conveyance(y: number, b: number, z: number, n: number): number {
  const s = section(y, b, z);
  return (s.area * Math.pow(s.radius, 2 / 3)) / n;
}

/** 求解渐变流水面线与断面水力要素。 */
export function solveGvf(input: GvfInput): GvfResult {
  validateInput(input);
  const b = input.bottomWidthM;
  const z = input.shape === "rect" ? 0 : input.sideSlope;
  const n = input.manningN;
  const S0 = input.bedSlope;
  const Q = input.discharge;
  const y0 = input.controlDepthM;
  const L = input.lengthM;

  // 正常水深：K(y) = Q/√S0
  const targetK = Q / Math.sqrt(S0);
  let lowN = 1e-4;
  let highN = 1;
  for (let i = 0; i < 60 && conveyance(highN, b, z, n) < targetK; i += 1) highN *= 1.6;
  for (let i = 0; i < 90; i += 1) {
    const mid = 0.5 * (lowN + highN);
    if (conveyance(mid, b, z, n) < targetK) lowN = mid;
    else highN = mid;
  }
  const yn = 0.5 * (lowN + highN);

  // 临界水深：Fr²(y) = 1
  let highC = 1;
  for (let i = 0; i < 80 && froudeSq(highC, b, z, Q) > 1; i += 1) highC *= 1.6;
  let lowC = 1e-5;
  for (let i = 0; i < 100; i += 1) {
    const mid = 0.5 * (lowC + highC);
    if (froudeSq(mid, b, z, Q) > 1) lowC = mid;
    else highC = mid;
  }
  const yc = 0.5 * (lowC + highC);
  const sc = section(yc, b, z);
  const ec = yc + sc.area / (2 * sc.top);

  let slopeClass: GvfResult["slopeClass"];
  if (yn > yc * 1.0005) slopeClass = "mild";
  else if (yn < yc * 0.9995) slopeClass = "steep";
  else slopeClass = "critical";

  let zone: number;
  if (slopeClass === "mild") {
    if (y0 > yn) zone = 1;
    else if (y0 > yc) zone = 2;
    else zone = 3;
  } else if (slopeClass === "steep") {
    if (y0 > yc) zone = 1;
    else if (y0 > yn) zone = 2;
    else zone = 3;
  } else {
    zone = y0 >= yc ? 1 : 3;
  }
  const letter = slopeClass === "mild" ? "M" : slopeClass === "steep" ? "S" : "C";
  const profileType = `${letter}${zone}`;

  const sc0 = section(y0, b, z);
  const controlFr = Math.sqrt(froudeSq(y0, b, z, Q));
  const controlVelocityMs = Q / sc0.area;
  const controlEnergyM = y0 + (Q * Q) / (2 * G0 * sc0.area * sc0.area);

  const derivative = (y: number): number => {
    const s = section(y, b, z);
    const sf = (n * n * Q * Q) / (Math.pow(s.area, 2) * Math.pow(s.radius, 4 / 3));
    const fr2 = froudeSq(y, b, z, Q);
    return (S0 - sf) / (1 - fr2);
  };

  const points: GvfPoint[] = [];
  const pushPoint = (x: number, y: number): void => {
    const s = section(y, b, z);
    const bed = -S0 * x;
    points.push({
      xM: x,
      bedElevM: bed,
      depthM: y,
      wseM: bed + y,
      areaM2: s.area,
      velocityMs: Q / s.area,
      fr: Math.sqrt(Math.max(0, froudeSq(y, b, z, Q))),
    });
  };
  pushPoint(0, y0);

  const sign = input.direction === "downstream" ? 1 : -1;
  const totalSteps = 2000;
  const dx = (sign * L) / totalSteps;
  const sampleStride = 10;
  let y = y0;
  let x = 0;
  let approachedCritical = false;
  let stopped = false;
  let actualLengthM = L;

  for (let step = 1; step <= totalSteps; step += 1) {
    const fr2 = froudeSq(y, b, z, Q);
    if (Math.abs(1 - fr2) < 0.015 || y <= 0.002) {
      approachedCritical = Math.abs(1 - fr2) < 0.015;
      stopped = true;
      actualLengthM = Math.abs((step - 1) * dx);
      break;
    }
    const k1 = derivative(y);
    const k2 = derivative(y + 0.5 * dx * k1);
    const k3 = derivative(y + 0.5 * dx * k2);
    const k4 = derivative(y + dx * k3);
    if (![k1, k2, k3, k4].every((v) => Number.isFinite(v))) {
      stopped = true;
      actualLengthM = Math.abs((step - 1) * dx);
      break;
    }
    const yNext = y + (dx / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (!Number.isFinite(yNext) || yNext <= 0 || yNext > 1e4) {
      stopped = true;
      approachedCritical = true;
      actualLengthM = Math.abs((step - 1) * dx);
      break;
    }
    y = yNext;
    x += dx;
    if (step % sampleStride === 0 || step === totalSteps) pushPoint(x, y);
    if (step === totalSteps) actualLengthM = L;
  }
  if (stopped && points.length > 0) {
    const last = points[points.length - 1]!;
    if (Math.abs(last.xM - x) > 1e-9 && x !== 0) pushPoint(x, y);
  }

  let maxDepth = y0;
  let minDepth = y0;
  for (const p of points) {
    if (p.depthM > maxDepth) maxDepth = p.depthM;
    if (p.depthM < minDepth) minDepth = p.depthM;
  }

  const eMax = Math.max(maxDepth * 1.5, yn * 1.8, yc * 2.5, y0 * 1.3);
  const specificEnergyCurve: { depthM: number; energyM: number }[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const yd = eMax * ((i + 1) / 81);
    const s = section(yd, b, z);
    specificEnergyCurve.push({
      depthM: yd,
      energyM: yd + (Q * Q) / (2 * G0 * s.area * s.area),
    });
  }

  return {
    shape: input.shape,
    bottomWidthM: b,
    sideSlope: z,
    manningN: n,
    bedSlope: S0,
    discharge: Q,
    controlDepthM: y0,
    direction: input.direction,
    lengthM: L,
    normalDepthM: yn,
    criticalDepthM: yc,
    criticalEnergyM: ec,
    slopeClass,
    profileType,
    controlFr,
    controlVelocityMs,
    controlAreaM2: sc0.area,
    controlEnergyM,
    points,
    actualLengthM,
    approachedCritical,
    stopped,
    bedDropM: S0 * L,
    specificEnergyCurve,
    maxDepthM: maxDepth,
    minDepthM: minDepth,
  };
}
