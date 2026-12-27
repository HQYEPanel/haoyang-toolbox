/**
 * 泵与管路系统工况点实验室：
 * 二次泵特性曲线 H_p(Q) = H0·s² − aQ² 与管路特性 H_sys(Q) = H_st + RQ² 求交，输出流量、扬程、
 * 效率、水力功率、轴功率，并识别无流量（静扬程过高）与超流量（Q ≥ 2Qr）情形。
 */

export interface PumpInput {
  /** 额定转速下关死扬程 H0（m） */
  shutoffHeadM: number;
  /** 额定流量 Qr（m³/h） */
  ratedFlowM3h: number;
  /** 额定流量下扬程 Hr（m） */
  ratedHeadM: number;
  /** 静扬程 H_st（m） */
  staticHeadM: number;
  /** 设计流量 Qd（m³/h），用于由设计损失折算管路阻力 */
  designFlowM3h: number;
  /** 设计流量下的管路损失 hL,d（m） */
  designLossM: number;
  /** 最高效率 η_max（0.1–0.95） */
  maxEfficiency: number;
  /** 转速比 s（0.3–1.5，相似定律） */
  speedRatio: number;
  /** 流体密度（kg/m³） */
  densityKgM3: number;
}

export interface PumpCurvePoint {
  flowM3h: number;
  headM: number;
}

export interface PumpResult {
  shutoffHeadM: number;
  ratedFlowM3h: number;
  ratedHeadM: number;
  staticHeadM: number;
  designFlowM3h: number;
  designLossM: number;
  maxEfficiency: number;
  speedRatio: number;
  densityKgM3: number;
  /** 泵曲线二次项系数 a = (H0 − Hr)/Qr² */
  pumpCoeff: number;
  /** 管路阻力系数 R = hL,d/Qd² */
  resistance: number;
  /** 调速后的关死扬程 H0·s² */
  effectiveShutoffHeadM: number;
  status: "ok" | "noflow" | "overload";
  operating: { flowM3h: number; headM: number } | null;
  operatingFlowM3h: number | null;
  operatingHeadM: number | null;
  pipeLossM: number | null;
  efficiencyPct: number | null;
  hydraulicPowerKw: number | null;
  shaftPowerKw: number | null;
  /** 工况流量与额定流量之比 */
  flowRatio: number | null;
  /** 泵曲线（81 点） */
  pumpCurve: PumpCurvePoint[];
  /** 管路曲线（81 点） */
  systemCurve: PumpCurvePoint[];
  /** 效率曲线 η(Q)（61 点，0–2Qr） */
  efficiencyCurve: { flowM3h: number; efficiency: number }[];
  /** 绘图流量上限 */
  chartMaxFlowM3h: number;
}

const G0 = 9.80665;

function validateInput(input: PumpInput): void {
  const nums = [
    input.shutoffHeadM,
    input.ratedFlowM3h,
    input.ratedHeadM,
    input.staticHeadM,
    input.designFlowM3h,
    input.designLossM,
    input.maxEfficiency,
    input.speedRatio,
    input.densityKgM3,
  ];
  if (nums.some((v) => !Number.isFinite(v))) throw new Error("input");
  if (input.shutoffHeadM < 1 || input.shutoffHeadM > 500) throw new Error("input");
  if (input.ratedFlowM3h < 1 || input.ratedFlowM3h > 100000) throw new Error("input");
  if (input.ratedHeadM < 0.1 || input.ratedHeadM >= input.shutoffHeadM) throw new Error("input");
  if (input.staticHeadM < 0 || input.staticHeadM > 500) throw new Error("input");
  if (input.designFlowM3h < 1 || input.designFlowM3h > 100000) throw new Error("input");
  if (input.designLossM < 0 || input.designLossM > 500) throw new Error("input");
  if (input.maxEfficiency < 0.1 || input.maxEfficiency > 0.95) throw new Error("input");
  if (input.speedRatio < 0.3 || input.speedRatio > 1.5) throw new Error("input");
  if (input.densityKgM3 < 500 || input.densityKgM3 > 2000) throw new Error("input");
}

/** 求解泵与管路工作点、功率与特性曲线。 */
export function solvePump(input: PumpInput): PumpResult {
  validateInput(input);
  const H0 = input.shutoffHeadM;
  const Qr = input.ratedFlowM3h;
  const a = (H0 - input.ratedHeadM) / (Qr * Qr);
  const R = input.designLossM / (input.designFlowM3h * input.designFlowM3h);
  const s = input.speedRatio;
  const effH0 = H0 * s * s;
  const gap = effH0 - input.staticHeadM;

  let status: PumpResult["status"] = "ok";
  let operating: { flowM3h: number; headM: number } | null = null;
  let efficiencyPct: number | null = null;
  let hydraulicPowerKw: number | null = null;
  let shaftPowerKw: number | null = null;
  let flowRatio: number | null = null;
  let pipeLossM: number | null = null;

  if (gap <= 0) {
    status = "noflow";
  } else {
    const qStar = Math.sqrt(gap / (a + R));
    const hStar = effH0 - a * qStar * qStar;
    operating = { flowM3h: qStar, headM: hStar };
    flowRatio = qStar / Qr;
    pipeLossM = R * qStar * qStar;
    if (flowRatio >= 2) {
      status = "overload";
    } else {
      const eta = input.maxEfficiency * (2 * flowRatio - flowRatio * flowRatio);
      efficiencyPct = eta * 100;
      hydraulicPowerKw = (input.densityKgM3 * G0 * qStar * hStar) / 3.6e6;
      shaftPowerKw = hydraulicPowerKw / eta;
    }
  }

  const chartMaxFlowM3h = Math.max(Qr * 1.5, (operating?.flowM3h ?? 0) * 1.15);
  const pumpCurve: PumpCurvePoint[] = [];
  const systemCurve: PumpCurvePoint[] = [];
  for (let i = 0; i <= 80; i += 1) {
    const q = (chartMaxFlowM3h * i) / 80;
    pumpCurve.push({ flowM3h: q, headM: effH0 - a * q * q });
    systemCurve.push({ flowM3h: q, headM: input.staticHeadM + R * q * q });
  }
  const efficiencyCurve: { flowM3h: number; efficiency: number }[] = [];
  for (let i = 0; i <= 60; i += 1) {
    const q = (2 * Qr * i) / 60;
    const x = q / Qr;
    efficiencyCurve.push({ flowM3h: q, efficiency: input.maxEfficiency * (2 * x - x * x) });
  }

  return {
    shutoffHeadM: H0,
    ratedFlowM3h: Qr,
    ratedHeadM: input.ratedHeadM,
    staticHeadM: input.staticHeadM,
    designFlowM3h: input.designFlowM3h,
    designLossM: input.designLossM,
    maxEfficiency: input.maxEfficiency,
    speedRatio: s,
    densityKgM3: input.densityKgM3,
    pumpCoeff: a,
    resistance: R,
    effectiveShutoffHeadM: effH0,
    status,
    operating,
    operatingFlowM3h: operating?.flowM3h ?? null,
    operatingHeadM: operating?.headM ?? null,
    pipeLossM,
    efficiencyPct,
    hydraulicPowerKw,
    shaftPowerKw,
    flowRatio,
    pumpCurve,
    systemCurve,
    efficiencyCurve,
    chartMaxFlowM3h,
  };
}
