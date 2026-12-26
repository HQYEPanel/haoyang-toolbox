/**
 * 三相异步电动机实验室：每相等效电路、转矩–转差率（转速）特性、起动与最大转矩、工作点。
 */

export interface MotorInput {
  /** 线电压（V） */
  vLine: number;
  /** 电源频率（Hz） */
  freqHz: number;
  /** 极对数 */
  polePairs: number;
  /** 定子电阻 R1（Ω） */
  r1: number;
  /** 定子漏抗 X1（Ω） */
  x1: number;
  /** 转子漏抗折算值 X2（Ω） */
  x2: number;
  /** 转子电阻折算值 R2（Ω） */
  r2: number;
  /** 励磁电抗 Xm（Ω） */
  xm: number;
  /** 负载转矩（N·m） */
  loadTorque: number;
}

export interface MotorOperating {
  slip: number;
  speedRpm: number;
  torqueNm: number;
  currentA: number;
  efficiencyPct: number;
  powerFactor: number;
  outputKw: number;
  inputKw: number;
}

export interface MotorPoint {
  slip: number;
  speedRpm: number;
  torqueNm: number;
  currentA: number;
  powerFactor: number;
  efficiencyPct: number;
}

export interface MotorResult {
  synchronousRpm: number;
  synchronousOmega: number;
  vPhase: number;
  maxTorque: number;
  criticalSlip: number;
  startingTorque: number;
  startingCurrent: number;
  operating: MotorOperating | null;
  stalled: boolean;
  curve: MotorPoint[];
}

interface Cx {
  re: number;
  im: number;
}

function cAdd(a: Cx, b: Cx): Cx {
  return { re: a.re + b.re, im: a.im + b.im };
}
function cMul(a: Cx, b: Cx): Cx {
  return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
}
function cDiv(a: Cx, b: Cx): Cx {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}

interface RawInput {
  vLine: number;
  freqHz: number;
  polePairs: number;
  r1: number;
  x1: number;
  x2: number;
  r2: number;
  xm: number;
}

function validateBase(input: RawInput): void {
  const { vLine, freqHz, polePairs, r1, x1, x2, r2, xm } = input;
  for (const v of [vLine, freqHz, polePairs, r1, x1, x2, r2, xm]) {
    if (!Number.isFinite(v)) throw new Error("input");
  }
  if (vLine < 10 || vLine > 15000) throw new Error("input");
  if (freqHz < 1 || freqHz > 300) throw new Error("input");
  if (!Number.isInteger(polePairs) || polePairs < 1 || polePairs > 8) throw new Error("input");
  if (r1 < 1e-4 || r1 > 100) throw new Error("input");
  if (x1 < 0 || x1 > 100) throw new Error("input");
  if (x2 < 0 || x2 > 100) throw new Error("input");
  if (r2 < 1e-4 || r2 > 100) throw new Error("input");
  if (xm < 0.1 || xm > 1000) throw new Error("input");
}

export function synchronousSpeedRpm(input: Pick<RawInput, "freqHz" | "polePairs">): number {
  return (60 * input.freqHz) / input.polePairs;
}

/** 给定转差率下的电气与机械量（s=0 为理想空载同步转速）。 */
export function motorAtSlip(input: RawInput, slip: number): MotorOperating {
  validateBase(input);
  if (!Number.isFinite(slip) || slip < 0 || slip > 1) throw new Error("input");
  const ns = synchronousSpeedRpm(input);
  const omega = (2 * Math.PI * ns) / 60;
  const vph = input.vLine / Math.sqrt(3);
  const lag = { re: 0, im: input.xm };
  if (slip < 1e-12) {
    const zin = { re: input.r1, im: input.x1 + input.xm };
    const i1 = cDiv({ re: vph, im: 0 }, zin);
    const i1Mag = Math.hypot(i1.re, i1.im);
    const pin = 3 * vph * i1.re;
    const pf = pin / (Math.sqrt(3) * input.vLine * i1Mag);
    return {
      slip: 0,
      speedRpm: ns,
      torqueNm: 0,
      currentA: i1Mag,
      efficiencyPct: 0,
      powerFactor: pf,
      outputKw: 0,
      inputKw: pin / 1000,
    };
  }
  const rr = input.r2 / slip;
  const z2 = { re: rr, im: input.x2 };
  const zpar = cDiv(cMul(lag, z2), cAdd(lag, z2));
  const zin = cAdd({ re: input.r1, im: input.x1 }, zpar);
  const i1 = cDiv({ re: vph, im: 0 }, zin);
  const i2 = cMul(i1, cDiv(lag, cAdd(lag, z2)));
  const i1Mag = Math.hypot(i1.re, i1.im);
  const i2Mag = Math.hypot(i2.re, i2.im);
  const pag = 3 * i2Mag * i2Mag * rr;
  const torque = pag / omega;
  const pmech = pag * (1 - slip);
  const pin = 3 * vph * i1.re;
  const pf = pin / (Math.sqrt(3) * input.vLine * i1Mag);
  return {
    slip,
    speedRpm: ns * (1 - slip),
    torqueNm: torque,
    currentA: i1Mag,
    efficiencyPct: pin > 0 ? (pmech / pin) * 100 : 0,
    powerFactor: pf,
    outputKw: pmech / 1000,
    inputKw: pin / 1000,
  };
}

function thevenin(input: RawInput): { vth: number; rth: number; xth: number } {
  const vph = input.vLine / Math.sqrt(3);
  const z1 = { re: input.r1, im: input.x1 };
  const zm = { re: 0, im: input.xm };
  const den = cAdd(z1, zm);
  const zth = cDiv(cMul(z1, zm), den);
  const ratio = cDiv(zm, den);
  return { vth: vph * Math.hypot(ratio.re, ratio.im), rth: zth.re, xth: zth.im };
}

export function solveMotor(input: MotorInput, points = 241): MotorResult {
  validateBase(input);
  if (!Number.isFinite(input.loadTorque) || input.loadTorque < 0 || input.loadTorque > 1e6) {
    throw new Error("input");
  }
  if (!Number.isInteger(points) || points < 41 || points > 4001) throw new Error("input");
  const base: RawInput = {
    vLine: input.vLine,
    freqHz: input.freqHz,
    polePairs: input.polePairs,
    r1: input.r1,
    x1: input.x1,
    x2: input.x2,
    r2: input.r2,
    xm: input.xm,
  };
  const ns = synchronousSpeedRpm(base);
  const omega = (2 * Math.PI * ns) / 60;
  const th = thevenin(base);
  const root = Math.sqrt(th.rth * th.rth + (th.xth + input.x2) ** 2);
  if (!(root > 0) || !(omega > 0)) throw new Error("input");
  const criticalSlip = input.r2 / root;
  const maxTorque = (3 * th.vth * th.vth) / (2 * omega * (th.rth + root));
  const starting = motorAtSlip(base, 1);
  if (!Number.isFinite(maxTorque)) throw new Error("input");

  let operating: MotorOperating | null = null;
  let stalled = false;
  if (input.loadTorque === 0) {
    operating = motorAtSlip(base, 0);
  } else if (input.loadTorque > maxTorque * (1 + 1e-9)) {
    stalled = true;
  } else {
    let lo = 0;
    let hi = Math.min(criticalSlip, 1);
    // 转矩在 [0, smax] 上单调递增
    if (motorAtSlip(base, hi).torqueNm < input.loadTorque) {
      stalled = true;
    } else {
      for (let i = 0; i < 100; i += 1) {
        const mid = (lo + hi) / 2;
        if (motorAtSlip(base, mid).torqueNm < input.loadTorque) lo = mid;
        else hi = mid;
      }
      operating = motorAtSlip(base, (lo + hi) / 2);
    }
  }

  const curve: MotorPoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const s = i / (points - 1);
    const op = motorAtSlip(base, s);
    curve.push({
      slip: s,
      speedRpm: op.speedRpm,
      torqueNm: op.torqueNm,
      currentA: op.currentA,
      powerFactor: op.powerFactor,
      efficiencyPct: op.efficiencyPct,
    });
  }

  return {
    synchronousRpm: ns,
    synchronousOmega: omega,
    vPhase: input.vLine / Math.sqrt(3),
    maxTorque,
    criticalSlip,
    startingTorque: starting.torqueNm,
    startingCurrent: starting.currentA,
    operating,
    stalled,
    curve,
  };
}
