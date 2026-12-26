/**
 * 行星齿轮系运动学实验室（纯函数）：
 * - 太阳轮齿数 zs、行星轮齿数 zp，同心装配要求内齿圈齿数 zr = zs + 2·zp；
 * - 转化机构（Willis）关系：(ωs − ωc) / (ωr − ωc) = −zr / zs；
 * - 行星轮自转：ωp = ωc − (zs / zp)·(ωs − ωc)；
 * - 三种固定方式：齿圈固定（太阳轮输入、行星架输出）、太阳轮固定（齿圈输入、行星架输出）、
 *   行星架固定（太阳轮输入、齿圈输出，转向相反）；
 * - 支持条件：三个行星轮沿圆周 120° 均布时要求 (zs + zr) 能被 3 整除，否则图示仅布置单个行星轮。
 * - 角速度单位 rpm，正负号表示相对输入转向相同或相反。
 */

export type GearMode = "ring-fixed" | "sun-fixed" | "carrier-fixed";
export type GearMember = "sun" | "planet" | "ring" | "carrier";

export const GEAR_MODES = ["ring-fixed", "sun-fixed", "carrier-fixed"] as const;

export interface PlanetaryInput {
  /** 太阳轮齿数 zs（6–120 的整数） */
  sunTeeth: number;
  /** 单个行星轮齿数 zp（4–80 的整数） */
  planetTeeth: number;
  /** 固定构件 */
  mode: GearMode;
  /** 输入构件转速（rpm，正数） */
  inputSpeed: number;
}

export interface PlanetaryResult {
  sunTeeth: number;
  planetTeeth: number;
  ringTeeth: number;
  mode: GearMode;
  fixedMember: GearMember;
  inputMember: GearMember;
  outputMember: GearMember;
  /** 各构件绝对角速度（rpm；负号表示与输入转向相反） */
  speeds: Record<GearMember, number>;
  /** 行星轮相对行星架的自转角速度（rpm） */
  planetRelative: number;
  /** 输出与输入转速之比（带符号）与传动比大小 */
  signedRatio: number;
  ratio: number;
  direction: "same" | "opposite";
  /** Willis 转化机构传动比 −zr/zs */
  willisRatio: number;
  /** 均布三行星轮装配条件是否满足 */
  balanced: boolean;
  planetCount: number;
}

function validate(input: PlanetaryInput): void {
  const { sunTeeth, planetTeeth, mode, inputSpeed } = input;
  if (!Number.isInteger(sunTeeth) || sunTeeth < 6 || sunTeeth > 120) throw new Error("input");
  if (!Number.isInteger(planetTeeth) || planetTeeth < 4 || planetTeeth > 80) throw new Error("input");
  if (mode !== "ring-fixed" && mode !== "sun-fixed" && mode !== "carrier-fixed") throw new Error("input");
  if (!Number.isFinite(inputSpeed) || inputSpeed <= 0 || inputSpeed > 1e6) throw new Error("input");
}

/** 求解行星齿轮系各构件转速与传动比。 */
export function solvePlanetary(input: PlanetaryInput): PlanetaryResult {
  validate(input);
  const zs = input.sunTeeth;
  const zp = input.planetTeeth;
  const zr = zs + 2 * zp;
  const willisRatio = -zr / zs;

  let omegaSun = 0;
  let omegaRing = 0;
  let omegaCarrier = 0;
  let fixedMember: GearMember;
  let inputMember: GearMember;
  let outputMember: GearMember;

  if (input.mode === "ring-fixed") {
    fixedMember = "ring";
    inputMember = "sun";
    outputMember = "carrier";
    omegaRing = 0;
    omegaSun = input.inputSpeed;
    omegaCarrier = (omegaSun * zs) / (zs + zr);
  } else if (input.mode === "sun-fixed") {
    fixedMember = "sun";
    inputMember = "ring";
    outputMember = "carrier";
    omegaSun = 0;
    omegaRing = input.inputSpeed;
    omegaCarrier = (omegaRing * zr) / (zs + zr);
  } else {
    fixedMember = "carrier";
    inputMember = "sun";
    outputMember = "ring";
    omegaCarrier = 0;
    omegaSun = input.inputSpeed;
    omegaRing = (-omegaSun * zs) / zr;
  }

  // 行星轮自转（绝对角速度），以及相对行星架的转速
  const planetRelative = (-zs / zp) * (omegaSun - omegaCarrier);
  const omegaPlanet = omegaCarrier + planetRelative;

  const speeds: Record<GearMember, number> = {
    sun: omegaSun,
    planet: omegaPlanet,
    ring: omegaRing,
    carrier: omegaCarrier,
  };
  const omegaIn = input.inputSpeed;
  const omegaOut = speeds[outputMember];
  const signedRatio = omegaOut / omegaIn;
  const balanced = (zs + zr) % 3 === 0;

  return {
    sunTeeth: zs,
    planetTeeth: zp,
    ringTeeth: zr,
    mode: input.mode,
    fixedMember,
    inputMember,
    outputMember,
    speeds,
    planetRelative,
    signedRatio,
    ratio: Math.abs(signedRatio),
    direction: signedRatio >= 0 ? "same" : "opposite",
    willisRatio,
    balanced,
    planetCount: balanced ? 3 : 1,
  };
}

/** 按齿数计算节圆半径（与齿数成正比，便于绘图；返回相对值）。 */
export function pitchRadii(sunTeeth: number, planetTeeth: number): {
  sun: number;
  planet: number;
  ring: number;
  orbit: number;
} {
  const ringTeeth = sunTeeth + 2 * planetTeeth;
  return {
    sun: sunTeeth / 2,
    planet: planetTeeth / 2,
    ring: ringTeeth / 2,
    orbit: sunTeeth / 2 + planetTeeth / 2,
  };
}
