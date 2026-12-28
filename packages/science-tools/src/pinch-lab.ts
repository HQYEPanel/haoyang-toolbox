/**
 * 换热网络夹点分析实验室：问题表算法求最小加热/冷却公用工程与夹点温度，
 * 并输出热/冷组合曲线、总组合曲线与换热区间明细。
 *
 * 组合曲线约定：热/冷曲线均以实际温度、自冷端（最低温度）起按焓升序累加；
 * 热曲线起点 (T_hot,min, 0)，冷曲线起点 (T_cold,min, QC,min)，
 * 两曲线在同一热量坐标下的最小垂直间距等于 ΔTmin（位于夹点），顶端水平间距为 QH,min。
 */

export interface PinchStreamInput {
  name: string;
  /** 入口温度（°C） */
  supplyC: number;
  /** 出口温度（°C） */
  targetC: number;
  /** 热容流率 CP（kW/K） */
  cp: number;
}

export interface PinchInput {
  hot: PinchStreamInput[];
  cold: PinchStreamInput[];
  /** 最小传热温差 ΔTmin（K） */
  minApproachK: number;
}

export interface PinchInterval {
  /** 区间上界（移位温度，°C） */
  upperShiftC: number;
  /** 区间下界（移位温度，°C） */
  lowerShiftC: number;
  hotCp: number;
  coldCp: number;
  /** 区间净余热（kW，热为正） */
  surplusKw: number;
  /** 调整后的向下热流（kW，非负） */
  heatFlowKw: number;
}

export interface PinchCurvePoint {
  /** 热/冷组合曲线为实际温度，总组合曲线为移位温度（°C） */
  tempC: number;
  /** 累计热量/热流（kW） */
  heatKw: number;
}

export interface PinchResult {
  hotDutyKw: number;
  coldDutyKw: number;
  minHeatingKw: number;
  minCoolingKw: number;
  maxRecoveryKw: number;
  pinchShiftC: number;
  pinchHotC: number;
  pinchColdC: number;
  multiplePinch: boolean;
  intervals: PinchInterval[];
  /** 热组合曲线（实际温度升序，热量自 0 起累加） */
  hotComposite: PinchCurvePoint[];
  /** 冷组合曲线（实际温度升序，热量自 QC,min 起累加） */
  coldComposite: PinchCurvePoint[];
  grandComposite: PinchCurvePoint[];
}

function validateStream(stream: PinchStreamInput, isHot: boolean, index: number): void {
  if (!stream || typeof stream.name !== "string" || !stream.name.trim()) throw new Error("input");
  if (stream.name.length > 24) throw new Error("input");
  if (!Number.isFinite(stream.supplyC) || !Number.isFinite(stream.targetC)) throw new Error("input");
  if (!Number.isFinite(stream.cp)) throw new Error("input");
  if (stream.supplyC < -100 || stream.supplyC > 1000) throw new Error("input");
  if (stream.targetC < -100 || stream.targetC > 1000) throw new Error("input");
  if (stream.cp < 0.005 || stream.cp > 100) throw new Error("input");
  if (isHot && !(stream.supplyC > stream.targetC)) throw new Error("input");
  if (!isHot && !(stream.targetC > stream.supplyC)) throw new Error("input");
  void index;
}

/** 解析热/冷物流文本：每行「名称, 入口温度, 出口温度, 热容流率」，支持逗号/空白/分号分隔。 */
export function parsePinchStreams(text: string): PinchStreamInput[] {
  if (typeof text !== "string") throw new Error("input");
  const rawLines = text
    .replace(/[；;]/g, "\n")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (rawLines.length === 0 || rawLines.length > 4) throw new Error("input");
  const out: PinchStreamInput[] = [];
  for (const line of rawLines) {
    const parts = line.replace(/[，,]/g, " ").split(/\s+/).filter((p) => p.length > 0);
    if (parts.length !== 4) throw new Error("input");
    const [name, a, b, c] = parts as [string, string, string, string];
    const supplyC = Number(a);
    const targetC = Number(b);
    const cp = Number(c);
    if (!Number.isFinite(supplyC) || !Number.isFinite(targetC) || !Number.isFinite(cp)) {
      throw new Error("input");
    }
    out.push({ name: name.slice(0, 24), supplyC, targetC, cp });
  }
  return out;
}

/** 求解夹点温差、最小公用工程与组合曲线。 */
export function solvePinch(input: PinchInput): PinchResult {
  if (!Array.isArray(input.hot) || !Array.isArray(input.cold)) throw new Error("input");
  if (input.hot.length < 1 || input.hot.length > 4) throw new Error("input");
  if (input.cold.length < 1 || input.cold.length > 4) throw new Error("input");
  if (!Number.isFinite(input.minApproachK) || input.minApproachK < 1 || input.minApproachK > 100) {
    throw new Error("input");
  }
  input.hot.forEach((s, i) => validateStream(s, true, i));
  input.cold.forEach((s, i) => validateStream(s, false, i));

  const dtMin = input.minApproachK;
  const half = dtMin / 2;
  let hotDutyKw = 0;
  let coldDutyKw = 0;
  const hotShifted = input.hot.map((s) => {
    hotDutyKw += s.cp * (s.supplyC - s.targetC);
    return {
      name: s.name,
      supplyC: s.supplyC,
      targetC: s.targetC,
      cp: s.cp,
      highShift: s.supplyC - half,
      lowShift: s.targetC - half,
    };
  });
  const coldShifted = input.cold.map((s) => {
    coldDutyKw += s.cp * (s.targetC - s.supplyC);
    return {
      name: s.name,
      supplyC: s.supplyC,
      targetC: s.targetC,
      cp: s.cp,
      highShift: s.targetC + half,
      lowShift: s.supplyC + half,
    };
  });

  const rawTemps: number[] = [];
  for (const s of hotShifted) rawTemps.push(s.highShift, s.lowShift);
  for (const s of coldShifted) rawTemps.push(s.highShift, s.lowShift);
  rawTemps.sort((a, b) => b - a);
  const temps: number[] = [];
  for (const value of rawTemps) {
    if (temps.length === 0 || Math.abs(temps[temps.length - 1]! - value) > 1e-9) temps.push(value);
  }

  const intervals: PinchInterval[] = [];
  for (let i = 0; i < temps.length - 1; i += 1) {
    const upper = temps[i]!;
    const lower = temps[i + 1]!;
    const width = upper - lower;
    if (width <= 1e-12) continue;
    const mid = (upper + lower) / 2;
    let hotCp = 0;
    let coldCp = 0;
    for (const s of hotShifted) if (mid <= s.highShift && mid >= s.lowShift) hotCp += s.cp;
    for (const s of coldShifted) if (mid <= s.highShift && mid >= s.lowShift) coldCp += s.cp;
    const surplusKw = (hotCp - coldCp) * width;
    intervals.push({
      upperShiftC: upper,
      lowerShiftC: lower,
      hotCp,
      coldCp,
      surplusKw,
      heatFlowKw: 0,
    });
  }

  const cascade: number[] = [0];
  for (const interval of intervals) {
    cascade.push(cascade[cascade.length - 1]! + interval.surplusKw);
  }
  let minCascade = 0;
  for (const value of cascade) if (value < minCascade) minCascade = value;
  const minHeatingKw = -minCascade;
  const adjusted = cascade.map((v) => Math.max(0, v + minHeatingKw));
  const minCoolingKw = adjusted[adjusted.length - 1]!;
  for (let i = 0; i < intervals.length; i += 1) intervals[i]!.heatFlowKw = adjusted[i]!;

  // 夹点：调整后热流为零的内部边界；不存在时取最小值所在边界
  const boundaryTemps: number[] = [];
  if (intervals.length > 0) {
    boundaryTemps.push(intervals[0]!.upperShiftC);
    for (const it of intervals) boundaryTemps.push(it.lowerShiftC);
  }
  let pinchIndex = 0;
  const zeroIndices: number[] = [];
  for (let j = 0; j < adjusted.length; j += 1) {
    if (adjusted[j]! <= 1e-7 * Math.max(1, hotDutyKw + coldDutyKw)) zeroIndices.push(j);
  }
  const internalZeros = zeroIndices.filter((j) => j > 0 && j < adjusted.length - 1);
  if (internalZeros.length > 0) {
    pinchIndex = internalZeros[0]!;
  } else {
    let best = 0;
    for (let j = 1; j < adjusted.length; j += 1) {
      if (adjusted[j]! < adjusted[best]!) best = j;
    }
    pinchIndex = best;
  }
  const pinchShiftC = boundaryTemps[Math.min(pinchIndex, boundaryTemps.length - 1)] ?? 0;
  const multiplePinch = internalZeros.length > 1;

  // 热组合曲线：自热流最低出口温度起按实际温度升序累加放热量（以冷端为焓零点）
  const hotTemps = Array.from(
    new Set(input.hot.flatMap((s) => [s.supplyC, s.targetC])),
  ).sort((a, b) => a - b);
  const hotComposite: PinchCurvePoint[] = [];
  let hotAcc = 0;
  if (hotTemps.length > 0) hotComposite.push({ tempC: hotTemps[0]!, heatKw: 0 });
  for (let i = 0; i < hotTemps.length - 1; i += 1) {
    const lower = hotTemps[i]!;
    const upper = hotTemps[i + 1]!;
    const mid = (upper + lower) / 2;
    let cpSum = 0;
    for (const s of input.hot) if (mid >= s.targetC && mid <= s.supplyC) cpSum += s.cp;
    hotAcc += cpSum * (upper - lower);
    hotComposite.push({ tempC: upper, heatKw: hotAcc });
  }

  // 冷组合曲线：同样自冷端按实际温度升序累加吸热量，并右移 QC,min（顶端与热曲线水平间距即 QH,min）
  const coldTemps = Array.from(
    new Set(input.cold.flatMap((s) => [s.supplyC, s.targetC])),
  ).sort((a, b) => a - b);
  const coldComposite: PinchCurvePoint[] = [];
  let coldAcc = minCoolingKw;
  if (coldTemps.length > 0) coldComposite.push({ tempC: coldTemps[0]!, heatKw: minCoolingKw });
  for (let i = 0; i < coldTemps.length - 1; i += 1) {
    const lower = coldTemps[i]!;
    const upper = coldTemps[i + 1]!;
    const mid = (upper + lower) / 2;
    let cpSum = 0;
    for (const s of input.cold) if (mid >= s.supplyC && mid <= s.targetC) cpSum += s.cp;
    coldAcc += cpSum * (upper - lower);
    coldComposite.push({ tempC: upper, heatKw: coldAcc });
  }

  const grandComposite: PinchCurvePoint[] = adjusted.map((heatKw, i) => ({
    tempC: boundaryTemps[Math.min(i, boundaryTemps.length - 1)] ?? 0,
    heatKw,
  }));

  return {
    hotDutyKw,
    coldDutyKw,
    minHeatingKw,
    minCoolingKw,
    maxRecoveryKw: Math.max(0, hotDutyKw - minCoolingKw),
    pinchShiftC,
    pinchHotC: pinchShiftC + half,
    pinchColdC: pinchShiftC - half,
    multiplePinch,
    intervals,
    hotComposite,
    coldComposite,
    grandComposite,
  };
}
