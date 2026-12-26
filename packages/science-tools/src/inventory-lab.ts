/**
 * 库存管理实验室：经济订货批量（允许/不允许缺货）、再订货点与安全库存、报童模型。
 */
import { normalCdf, normalPdf, normalQuantile } from "./statistics";

export const INVENTORY_MODELS = ["eoq", "newsvendor"] as const;
export type InventoryModel = (typeof INVENTORY_MODELS)[number];

export interface EoqInput {
  /** 年需求 D（件/年） */
  demand: number;
  /** 每次订货固定成本 S（元/次） */
  orderCost: number;
  /** 单位年持有成本 H（元/件·年） */
  holdingCost: number;
  /** 单位年缺货成本 p（元/件·年），0 或缺省表示不允许缺货 */
  shortageCost?: number;
  /** 单价（元/件），用于计算年采购金额 */
  unitCost?: number;
}

export interface EoqResult {
  quantity: number;
  maxShortage: number;
  ordersPerYear: number;
  cycleDays: number;
  orderCost: number;
  holdingCost: number;
  shortageCost: number;
  totalCost: number;
  purchaseCost: number;
  backorder: boolean;
}

export interface EoqCurvePoint {
  quantity: number;
  orderCost: number;
  holdingCost: number;
  shortageCost: number;
  totalCost: number;
}

export interface NewsvendorInput {
  meanDemand: number;
  stdDemand: number;
  cost: number;
  price: number;
  salvage: number;
}

export interface NewsvendorResult {
  criticalRatio: number;
  z: number;
  quantity: number;
  expectedProfit: number;
  expectedSales: number;
  expectedShortage: number;
  expectedLeftover: number;
  serviceLevel: number;
}

export interface NewsvendorCurvePoint {
  quantity: number;
  profit: number;
}

export interface ReorderInput {
  dailyDemand: number;
  dailyDemandStd: number;
  leadTimeDays: number;
  /** 周期服务水平（0.5–0.9999） */
  serviceLevel: number;
}

export interface ReorderResult {
  z: number;
  safetyStock: number;
  reorderPoint: number;
  demandDuringLeadTime: number;
  leadTimeStd: number;
  cycleServiceLevel: number;
}

export function solveEoq(input: EoqInput, annualDays = 365): EoqResult {
  const { demand, orderCost, holdingCost } = input;
  const shortageCost = input.shortageCost ?? 0;
  const unitCost = input.unitCost ?? 0;
  for (const v of [demand, orderCost, holdingCost, shortageCost, unitCost, annualDays]) {
    if (!Number.isFinite(v)) throw new Error("input");
  }
  if (demand <= 0 || demand > 1e9) throw new Error("input");
  if (orderCost <= 0 || orderCost > 1e9) throw new Error("input");
  if (holdingCost <= 0 || holdingCost > 1e9) throw new Error("input");
  if (shortageCost < 0 || shortageCost > 1e9) throw new Error("input");
  if (unitCost < 0 || unitCost > 1e9) throw new Error("input");
  if (annualDays < 1 || annualDays > 366) throw new Error("input");
  const backorder = shortageCost > 0;
  const quantity = backorder
    ? Math.sqrt(((2 * demand * orderCost) / holdingCost) * ((holdingCost + shortageCost) / shortageCost))
    : Math.sqrt((2 * demand * orderCost) / holdingCost);
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("toolarge");
  const maxShortage = backorder ? (quantity * holdingCost) / (holdingCost + shortageCost) : 0;
  const order = (demand * orderCost) / quantity;
  const holding = (holdingCost * (quantity - maxShortage) ** 2) / (2 * quantity);
  const shortage = backorder ? (shortageCost * maxShortage ** 2) / (2 * quantity) : 0;
  const total = order + holding + shortage;
  return {
    quantity,
    maxShortage,
    ordersPerYear: demand / quantity,
    cycleDays: (annualDays * quantity) / demand,
    orderCost: order,
    holdingCost: holding,
    shortageCost: shortage,
    totalCost: total,
    purchaseCost: demand * unitCost,
    backorder,
  };
}

/** EOQ 年成本曲线（Q 从 0.2Q* 到 2.5Q*），缺货量按最优比例随 Q 缩放。 */
export function eoqCostCurve(input: EoqInput, points = 121): EoqCurvePoint[] {
  if (!Number.isInteger(points) || points < 21 || points > 2001) throw new Error("input");
  const opt = solveEoq(input);
  const p = input.shortageCost ?? 0;
  const H = input.holdingCost;
  const D = input.demand;
  const S = input.orderCost;
  const out: EoqCurvePoint[] = [];
  const lo = opt.quantity * 0.2;
  const hi = opt.quantity * 2.5;
  for (let i = 0; i < points; i += 1) {
    const q = lo + ((hi - lo) * i) / (points - 1);
    const B = p > 0 ? (q * H) / (H + p) : 0;
    const orderCost = (D * S) / q;
    const holdingCost = (H * (q - B) ** 2) / (2 * q);
    const shortageCost = p > 0 ? (p * B * B) / (2 * q) : 0;
    out.push({ quantity: q, orderCost, holdingCost, shortageCost, totalCost: orderCost + holdingCost + shortageCost });
  }
  return out;
}

function validateNewsvendor(input: NewsvendorInput): void {
  const { meanDemand, stdDemand, cost, price, salvage } = input;
  for (const v of [meanDemand, stdDemand, cost, price, salvage]) {
    if (!Number.isFinite(v)) throw new Error("input");
  }
  if (meanDemand <= 0 || meanDemand > 1e9) throw new Error("input");
  if (stdDemand < 0 || stdDemand > meanDemand * 10) throw new Error("input");
  if (cost <= 0 || cost > 1e9) throw new Error("input");
  if (price <= cost || price > 1e9) throw new Error("input");
  if (salvage < 0 || salvage >= cost) throw new Error("input");
}

/** 给定期望需求为正态分布时报童模型在订货量 q 下的期望利润。 */
export function newsvendorProfitAt(input: NewsvendorInput, quantity: number): number {
  validateNewsvendor(input);
  if (!Number.isFinite(quantity) || quantity < 0) throw new Error("input");
  const { meanDemand: mu, stdDemand: sigma, cost, price, salvage } = input;
  const cu = price - cost;
  const co = cost - salvage;
  if (sigma === 0) {
    const sold = Math.min(mu, quantity);
    return price * sold + salvage * (quantity - sold) - cost * quantity;
  }
  const z = (quantity - mu) / sigma;
  const loss = normalPdf(z) - z * (1 - normalCdf(z));
  // 缺货成本 CU 作用于期望缺货量，过剩成本 CO 作用于期望剩余量
  return cu * mu - sigma * ((cu + co) * loss + co * z);
}

export function solveNewsvendor(input: NewsvendorInput): NewsvendorResult {
  validateNewsvendor(input);
  const { meanDemand: mu, stdDemand: sigma, cost, price, salvage } = input;
  const cu = price - cost;
  const co = cost - salvage;
  const criticalRatio = cu / (cu + co);
  const z = normalQuantile(criticalRatio);
  const quantity = mu + z * sigma;
  const loss = normalPdf(z) - z * (1 - normalCdf(z));
  const expectedShortage = sigma * loss;
  const expectedLeftover = sigma * (z + loss);
  const expectedSales = mu - expectedShortage;
  return {
    criticalRatio,
    z: sigma === 0 ? 0 : z,
    quantity,
    expectedProfit: newsvendorProfitAt(input, quantity),
    expectedSales,
    expectedShortage,
    expectedLeftover,
    serviceLevel: sigma === 0 ? 1 : criticalRatio,
  };
}

/** 报童模型期望利润随订货量变化的曲线。 */
export function newsvendorCurve(input: NewsvendorInput, points = 121): NewsvendorCurvePoint[] {
  if (!Number.isInteger(points) || points < 21 || points > 2001) throw new Error("input");
  validateNewsvendor(input);
  const { meanDemand: mu, stdDemand: sigma } = input;
  const opt = solveNewsvendor(input);
  let lo: number;
  let hi: number;
  if (sigma === 0) {
    lo = mu * 0.4;
    hi = mu * 1.6;
  } else {
    const span = Math.max(3.5, Math.abs(opt.z) + 1.5);
    lo = Math.max(0, mu - span * sigma);
    hi = mu + span * sigma;
  }
  const out: NewsvendorCurvePoint[] = [];
  for (let i = 0; i < points; i += 1) {
    const q = lo + ((hi - lo) * i) / (points - 1);
    out.push({ quantity: q, profit: newsvendorProfitAt(input, q) });
  }
  return out;
}

export function reorderPolicy(input: ReorderInput): ReorderResult {
  const { dailyDemand, dailyDemandStd, leadTimeDays, serviceLevel } = input;
  for (const v of [dailyDemand, dailyDemandStd, leadTimeDays, serviceLevel]) {
    if (!Number.isFinite(v)) throw new Error("input");
  }
  if (dailyDemand <= 0 || dailyDemand > 1e6) throw new Error("input");
  if (dailyDemandStd < 0 || dailyDemandStd > 1e6) throw new Error("input");
  if (leadTimeDays <= 0 || leadTimeDays > 365) throw new Error("input");
  if (serviceLevel <= 0.5 || serviceLevel >= 0.9999) throw new Error("input");
  const z = normalQuantile(serviceLevel);
  const leadTimeStd = dailyDemandStd * Math.sqrt(leadTimeDays);
  const safetyStock = z * leadTimeStd;
  const demandDuringLeadTime = dailyDemand * leadTimeDays;
  return {
    z,
    safetyStock,
    reorderPoint: demandDuringLeadTime + safetyStock,
    demandDuringLeadTime,
    leadTimeStd,
    cycleServiceLevel: serviceLevel,
  };
}
