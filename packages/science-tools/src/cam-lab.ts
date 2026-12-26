/**
 * 对心直动滚子从动件盘形凸轮实验室（纯函数）：
 * - 运动规律（升程与回程共用）：简谐 harmonic、摆线 cycloidal、等加速等减速 parabolic；
 * - 凸轮转角按周期 360° 划分：升程角 β1、远休止角 β2、回程角 β3、近休止角 360° − β1 − β2 − β3；
 * - 位移 s(θ)、对凸轮转角的一阶/二阶导数 ds/dθ、d²s/dθ²（θ 以弧度计）；
 *   线速度 v = ω·ds/dθ，线加速度 a = ω²·d²s/dθ²，ω = 2π·n/60（n 为 rpm）；
 * - 理论廓线（滚子中心轨迹）为极坐标曲线 r(θ) = r0 + s(θ)；实际凸轮廓线为理论廓线沿内法线偏置滚子半径 rr：
 *   P(θ) = r(cosθ, sinθ)，P' = r'(cosθ, sinθ) + r(−sinθ, cosθ)，内法线 n = (−P'_y, P'_x) / |P'|；
 * - 压力角 tanα = |ds/dθ| / (r0 + s)；理论廓线曲率半径 ρ = (r² + r'²)^(3/2) / |r² + 2r'² − r·r''|；
 *   当 rr ≥ ρ_min 时发生根切，当最大压力角超过 30° 时给出提示。
 */

export const CAM_LAWS = ["harmonic", "cycloidal", "parabolic"] as const;
export type CamLaw = (typeof CAM_LAWS)[number];

export interface CamInput {
  /** 基圆半径 r0（mm，10–1000） */
  baseRadius: number;
  /** 滚子半径 rr（mm，0 ≤ rr < r0） */
  rollerRadius: number;
  /** 行程（升程）h（mm，1–500） */
  lift: number;
  /** 推程角 β1（度，10–300） */
  riseAngleDeg: number;
  /** 远休止角 β2（度，0–300） */
  highDwellDeg: number;
  /** 回程角 β3（度，10–300） */
  returnAngleDeg: number;
  /** 运动规律 */
  law: CamLaw;
  /** 凸轮转速（rpm，0.1–10000） */
  speedRpm: number;
}

export interface CamState {
  angleDeg: number;
  phase: "rise" | "high" | "return" | "low";
  /** 位移（mm） */
  s: number;
  /** 对凸轮转角的一阶导数 ds/dθ（mm/rad） */
  ds: number;
  /** 对凸轮转角的二阶导数 d²s/dθ²（mm/rad²） */
  dds: number;
  /** 从动件速度（mm/s） */
  velocity: number;
  /** 从动件加速度（mm/s²） */
  acceleration: number;
  /** 理论廓线极径 r0 + s（mm） */
  pitchRadius: number;
  /** 压力角（度） */
  pressureAngleDeg: number;
}

export interface CamProfilePoint {
  angleDeg: number;
  /** 实际凸轮廓线直角坐标（mm，凸轮固定坐标系） */
  x: number;
  y: number;
  /** 理论廓线（滚子中心）坐标（mm） */
  pitchX: number;
  pitchY: number;
  s: number;
  velocity: number;
  acceleration: number;
  pressureAngleDeg: number;
  pitchRadius: number;
  phase: "rise" | "high" | "return" | "low";
}

export interface CamResult {
  input: CamInput;
  lowDwellDeg: number;
  profile: CamProfilePoint[];
  maxPressureAngleDeg: number;
  maxPressureAngleAtDeg: number;
  minCurvatureRadius: number;
  /** 滚子半径不小于最小曲率半径，存在根切风险 */
  undercut: boolean;
  /** 最大压力角超过 30° */
  pressureWarn: boolean;
  pressureLimitDeg: number;
}

function validate(input: CamInput): void {
  const { baseRadius, rollerRadius, lift, riseAngleDeg, highDwellDeg, returnAngleDeg, law, speedRpm } = input;
  const nums = [baseRadius, rollerRadius, lift, riseAngleDeg, highDwellDeg, returnAngleDeg, speedRpm];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (!CAM_LAWS.includes(law)) throw new Error("input");
  if (!(baseRadius >= 10 && baseRadius <= 1000)) throw new Error("input");
  if (!(rollerRadius >= 0 && rollerRadius < baseRadius)) throw new Error("input");
  if (!(lift >= 1 && lift <= 500)) throw new Error("input");
  if (!(riseAngleDeg >= 10 && riseAngleDeg <= 300)) throw new Error("input");
  if (!(highDwellDeg >= 0 && highDwellDeg <= 300)) throw new Error("input");
  if (!(returnAngleDeg >= 10 && returnAngleDeg <= 300)) throw new Error("input");
  if (riseAngleDeg + highDwellDeg + returnAngleDeg > 360 + 1e-9) throw new Error("input");
  if (!(speedRpm >= 0.1 && speedRpm <= 10000)) throw new Error("input");
}

function motionFraction(law: CamLaw, u: number): { f: number; fp: number; fpp: number } {
  const clamped = Math.min(1, Math.max(0, u));
  if (law === "harmonic") {
    return {
      f: 0.5 * (1 - Math.cos(Math.PI * clamped)),
      fp: 0.5 * Math.PI * Math.sin(Math.PI * clamped),
      fpp: 0.5 * Math.PI * Math.PI * Math.cos(Math.PI * clamped),
    };
  }
  if (law === "cycloidal") {
    return {
      f: clamped - Math.sin(2 * Math.PI * clamped) / (2 * Math.PI),
      fp: 1 - Math.cos(2 * Math.PI * clamped),
      fpp: 2 * Math.PI * Math.sin(2 * Math.PI * clamped),
    };
  }
  if (clamped <= 0.5) {
    return { f: 2 * clamped * clamped, fp: 4 * clamped, fpp: 4 };
  }
  const v = 1 - clamped;
  return { f: 1 - 2 * v * v, fp: 4 * v, fpp: -4 };
}

/** 在 [0, 360) 范围内直接求状态（不做角度归一化）。 */
function stateAt(input: CamInput, angleDeg: number): CamState {
  const beta1 = input.riseAngleDeg;
  const beta2 = input.highDwellDeg;
  const beta3 = input.returnAngleDeg;
  const omega = (2 * Math.PI * input.speedRpm) / 60;
  let phase: CamState["phase"];
  let s: number;
  let ds: number;
  let dds: number;

  if (angleDeg < beta1) {
    phase = "rise";
    const betaRad = (beta1 * Math.PI) / 180;
    const { f, fp, fpp } = motionFraction(input.law, angleDeg / beta1);
    s = input.lift * f;
    ds = (input.lift * fp) / betaRad;
    dds = (input.lift * fpp) / (betaRad * betaRad);
  } else if (angleDeg < beta1 + beta2) {
    phase = "high";
    s = input.lift;
    ds = 0;
    dds = 0;
  } else if (angleDeg < beta1 + beta2 + beta3) {
    phase = "return";
    const betaRad = (beta3 * Math.PI) / 180;
    const u = (angleDeg - beta1 - beta2) / beta3;
    const { f, fp, fpp } = motionFraction(input.law, u);
    s = input.lift * (1 - f);
    ds = (-input.lift * fp) / betaRad;
    dds = (-input.lift * fpp) / (betaRad * betaRad);
  } else {
    phase = "low";
    s = 0;
    ds = 0;
    dds = 0;
  }
  const pitchRadius = input.baseRadius + s;
  const pressureAngleDeg = (Math.atan2(Math.abs(ds), pitchRadius) * 180) / Math.PI;
  return {
    angleDeg,
    phase,
    s,
    ds,
    dds,
    velocity: omega * ds,
    acceleration: omega * omega * dds,
    pitchRadius,
    pressureAngleDeg,
  };
}

/** 指定凸轮转角下的位移、速度、加速度与压力角（角度自动按 360° 取模）。 */
export function camMotion(input: CamInput, angleDeg: number): CamState {
  validate(input);
  if (!Number.isFinite(angleDeg)) throw new Error("input");
  const wrapped = ((angleDeg % 360) + 360) % 360;
  return stateAt(input, wrapped);
}

/** 生成凸轮实际廓线、理论廓线及压力角/根切校核。 */
export function camProfile(input: CamInput, samples = 361): CamResult {
  validate(input);
  if (!Number.isInteger(samples) || samples < 61 || samples > 3601) throw new Error("input");
  const beta1 = input.riseAngleDeg;
  const beta2 = input.highDwellDeg;
  const beta3 = input.returnAngleDeg;
  const lowDwellDeg = 360 - beta1 - beta2 - beta3;

  // 绘制采样：均匀点 + 相界点（保证尖角与休止边界处曲线准确）
  const angleSet = new Set<number>();
  for (let i = 0; i < samples; i += 1) angleSet.add((360 * i) / samples);
  angleSet.add(0);
  angleSet.add(360);
  for (const boundary of [beta1, beta1 + beta2, beta1 + beta2 + beta3]) {
    if (boundary > 0 && boundary < 360) angleSet.add(boundary);
  }
  const angles = [...angleSet].sort((a, b) => a - b);

  const profile: CamProfilePoint[] = angles.map((angleDeg) => {
    const theta = (angleDeg * Math.PI) / 180;
    const state = stateAt(input, angleDeg >= 360 ? 0 : angleDeg);
    const r = input.baseRadius + state.s;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const pitchX = r * cos;
    const pitchY = r * sin;
    // 理论廓线切向量 P' = r'(cos, sin) + r(-sin, cos)
    const tx = state.ds * cos - r * sin;
    const ty = state.ds * sin + r * cos;
    const tn = Math.hypot(tx, ty) || 1;
    // 逆时针方向的内法线
    const nx = -ty / tn;
    const ny = tx / tn;
    const x = pitchX + input.rollerRadius * nx;
    const y = pitchY + input.rollerRadius * ny;
    return {
      angleDeg,
      x,
      y,
      pitchX,
      pitchY,
      s: state.s,
      velocity: state.velocity,
      acceleration: state.acceleration,
      pressureAngleDeg: state.pressureAngleDeg,
      pitchRadius: r,
      phase: state.phase,
    };
  });

  // 以 0.25° 细扫描求最大压力角与最小曲率半径
  const fineSteps = 1440;
  let maxPressureAngleDeg = 0;
  let maxPressureAngleAtDeg = 0;
  let minCurvatureRadius = Number.POSITIVE_INFINITY;
  for (let i = 0; i < fineSteps; i += 1) {
    const angleDeg = (360 * i) / fineSteps;
    const state = stateAt(input, angleDeg);
    if (state.pressureAngleDeg > maxPressureAngleDeg) {
      maxPressureAngleDeg = state.pressureAngleDeg;
      maxPressureAngleAtDeg = angleDeg;
    }
    const r = input.baseRadius + state.s;
    const rp = state.ds;
    const rpp = state.dds;
    const curvature = Math.abs(r * r + 2 * rp * rp - r * rpp);
    const radius = Math.pow(r * r + rp * rp, 1.5) / Math.max(curvature, 1e-12);
    if (radius < minCurvatureRadius) minCurvatureRadius = radius;
  }

  return {
    input: { ...input },
    lowDwellDeg,
    profile,
    maxPressureAngleDeg,
    maxPressureAngleAtDeg,
    minCurvatureRadius,
    undercut: input.rollerRadius >= minCurvatureRadius,
    pressureWarn: maxPressureAngleDeg > 30,
    pressureLimitDeg: 30,
  };
}
