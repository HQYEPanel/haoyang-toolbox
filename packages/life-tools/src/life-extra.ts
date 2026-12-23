/**
 * 生活杂项估算：合租分摊、血型遗传、排卵期、油耗、阶梯电费、快递体积重、
 * 租房费用、出行油费、停车费、空调匹数、瓷砖用量、食谱缩放、体感温度、
 * 风寒指数、露点温度、存款目标。均为本地数学 / 规则估算，仅供参考。
 */

function requireAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || value < min || value > max) throw new Error("invalid");
  return value;
}


/* ---------- 合租分摊 ---------- */

export interface HouseShareInput {
  rent: number;
  water: number;
  electric: number;
  gas: number;
  net: number;
  people: number;
}

export interface HouseShareResult {
  total: number;
  perPerson: number;
  people: number;
}

/** 房租 + 水 + 电 + 燃气 + 网费按人数平均分摊；人数 1–30。 */
export function houseShare(fields: HouseShareInput): HouseShareResult {
  const rent = requireAmount(fields.rent, 0, 10_000_000);
  const water = requireAmount(fields.water, 0, 10_000_000);
  const electric = requireAmount(fields.electric, 0, 10_000_000);
  const gas = requireAmount(fields.gas, 0, 10_000_000);
  const net = requireAmount(fields.net, 0, 10_000_000);
  const people = requireAmount(fields.people, 1, 30);
  const total = rent + water + electric + gas + net;
  return { total, perPerson: total / people, people };
}

/* ---------- 血型遗传 ---------- */

export const ABO_TYPES = ["A", "B", "AB", "O"] as const;
export type AboType = (typeof ABO_TYPES)[number];
export type RhType = "+" | "-";

const BLOOD_CHILDREN: Record<string, AboType[]> = {
  "A|A": ["A", "O"],
  "A|AB": ["A", "B", "AB"],
  "A|B": ["A", "B", "AB", "O"],
  "A|O": ["A", "O"],
  "AB|AB": ["A", "B", "AB"],
  "AB|B": ["A", "B", "AB"],
  "AB|O": ["A", "B"],
  "B|B": ["B", "O"],
  "B|O": ["B", "O"],
  "O|O": ["O"],
};

export interface BloodResult {
  abo: AboType[];
  rh: RhType[];
}

/** 父母 ABO 与 Rh → 孩子可能出现的 ABO 与 Rh 类型（Rh 双阴只可能阴性，其余含正负）。 */
export function bloodChildren(father: AboType, mother: AboType, fatherRh: RhType, motherRh: RhType): BloodResult {
  if (!ABO_TYPES.includes(father) || !ABO_TYPES.includes(mother)) throw new Error("invalid");
  if ((fatherRh !== "+" && fatherRh !== "-") || (motherRh !== "+" && motherRh !== "-")) throw new Error("invalid");
  const key = [father, mother].sort().join("|");
  const abo = BLOOD_CHILDREN[key];
  if (!abo) throw new Error("invalid");
  const rh: RhType[] = fatherRh === "-" && motherRh === "-" ? ["-"] : ["+", "-"];
  return { abo, rh };
}

/* ---------- 排卵期 ---------- */

export interface OvulationPlan {
  next: Date;
  ovulation: Date;
  fertileFrom: Date;
  fertileTo: Date;
  periodEnd: Date;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12, 0, 0, 0);
}

/** 末次月经第一天 + 周期 21–45 天 → 下次月经、排卵日（下次月经前 14 天）、易孕期与经期结束日。 */
export function ovulationPlan(lmp: Date, cycle: number): OvulationPlan {
  if (!(lmp instanceof Date) || Number.isNaN(lmp.getTime())) throw new Error("invalid");
  const length = Math.round(requireAmount(cycle, 21, 45));
  const start = new Date(lmp.getFullYear(), lmp.getMonth(), lmp.getDate(), 12, 0, 0, 0);
  const next = addDays(start, length);
  const ovulation = addDays(next, -14);
  return {
    next,
    ovulation,
    fertileFrom: addDays(ovulation, -5),
    fertileTo: addDays(ovulation, 4),
    periodEnd: addDays(start, 4),
  };
}

/* ---------- 油耗计算 ---------- */

export interface FuelEconomyResult {
  per100: number;
  perKm: number | null;
  total: number | null;
}

/** 里程（km）与加油升数 → 百公里油耗；传入有效油价时附每公里油费与总油费。 */
export function fuelEconomy(km: number, liters: number, price: number): FuelEconomyResult {
  if (!(km > 0) || km > 1_000_000 || !(liters > 0) || liters > 10_000) throw new Error("invalid");
  const hasPrice = Number.isFinite(price) && price > 0;
  return {
    per100: (liters / km) * 100,
    perKm: hasPrice ? (liters * price) / km : null,
    total: hasPrice ? liters * price : null,
  };
}

/* ---------- 阶梯电费 ---------- */

export interface PowerBillInput {
  kwh: number;
  cap1: number;
  cap2: number;
  price1: number;
  price2: number;
  price3: number;
}

export interface PowerBillResult {
  q1: number;
  q2: number;
  q3: number;
  cost1: number;
  cost2: number;
  cost3: number;
  total: number;
}

/** 三档阶梯电量与单价 → 各档电量 / 电费与合计；二档上限不得小于一档。 */
export function calcPowerBill(fields: PowerBillInput): PowerBillResult {
  const usage = requireAmount(fields.kwh, 0, 1_000_000);
  const cap1 = requireAmount(fields.cap1, 0, 100_000);
  const cap2 = requireAmount(fields.cap2, 0, 100_000);
  if (cap2 < cap1) throw new Error("invalid");
  const price1 = requireAmount(fields.price1, 0, 20);
  const price2 = requireAmount(fields.price2, 0, 20);
  const price3 = requireAmount(fields.price3, 0, 20);
  const q1 = Math.min(usage, cap1);
  const q2 = Math.min(Math.max(0, usage - cap1), Math.max(0, cap2 - cap1));
  const q3 = Math.max(0, usage - cap2);
  const cost1 = q1 * price1;
  const cost2 = q2 * price2;
  const cost3 = q3 * price3;
  return { q1, q2, q3, cost1, cost2, cost3, total: cost1 + cost2 + cost3 };
}

/* ---------- 快递体积重 ---------- */

export interface ParcelInput {
  length: number;
  width: number;
  height: number;
  kg: number;
  divisor: number;
}

export interface ParcelResult {
  volume: number;
  volumetric: number;
  actual: number;
  chargeable: number;
}

/** 长宽高（厘米）与实重（公斤）→ 体积重 = 长×宽×高 ÷ 抛比；计费重量取较大值。 */
export function calcParcel(fields: ParcelInput): ParcelResult {
  const length = requireAmount(fields.length, 0.1, 500);
  const width = requireAmount(fields.width, 0.1, 500);
  const height = requireAmount(fields.height, 0.1, 500);
  const kg = requireAmount(fields.kg, 0, 2000);
  const divisor = requireAmount(fields.divisor, 1000, 20_000);
  const volume = length * width * height;
  const volumetric = volume / divisor;
  return { volume, volumetric, actual: kg, chargeable: Math.max(kg, volumetric) };
}

/* ---------- 租房费用 ---------- */

export interface LeaseInput {
  rent: number;
  deposit: number;
  agency: number;
}

export interface LeaseResult {
  depositPay: number;
  agencyPay: number;
  first: number;
  yearly: number;
}

/** 月租、押金月数、中介月数 → 押金、中介费、入住先付与一年租金。 */
export function calcLease(fields: LeaseInput): LeaseResult {
  const rent = requireAmount(fields.rent, 100, 1_000_000);
  const deposit = requireAmount(fields.deposit, 0, 12);
  const agency = requireAmount(fields.agency, 0, 3);
  const depositPay = rent * deposit;
  const agencyPay = rent * agency;
  return { depositPay, agencyPay, first: rent + depositPay + agencyPay, yearly: rent * 12 };
}

/* ---------- 出行油费 ---------- */

export interface TripInput {
  km: number;
  per100: number;
  price: number;
}

export interface TripResult {
  liters: number;
  cost: number;
}

/** 路程 × 百公里油耗 ÷ 100 → 需加油升数与油费。 */
export function calcTrip(fields: TripInput): TripResult {
  const km = requireAmount(fields.km, 1, 20_000);
  const per100 = requireAmount(fields.per100, 2, 40);
  const price = requireAmount(fields.price, 0.5, 50);
  const liters = (km / 100) * per100;
  return { liters, cost: liters * price };
}

/* ---------- 停车费 ---------- */

export interface ParkingInput {
  minutes: number;
  free: number;
  rate: number;
  unit: number;
  cap: number;
}

export interface ParkingResult {
  fee: number;
  billable: number;
  blocks: number;
}

/** 超出免费时长后按计费单位（分钟）向上取整，再按每小时单价计费；cap > 0 时封顶。 */
export function calcParking(fields: ParkingInput): ParkingResult {
  const minutes = requireAmount(fields.minutes, 0, 24 * 60);
  const free = requireAmount(fields.free, 0, 240);
  const rate = requireAmount(fields.rate, 0, 200);
  const unit = Math.round(requireAmount(fields.unit, 1, 60));
  const cap = requireAmount(fields.cap, 0, 10_000);
  const billable = Math.max(0, minutes - free);
  if (billable === 0) return { fee: 0, billable: 0, blocks: 0 };
  const blocks = Math.ceil(billable / unit);
  const raw = ((blocks * unit) / 60) * rate;
  return { fee: cap > 0 ? Math.min(cap, raw) : raw, billable, blocks };
}

/* ---------- 空调匹数 ---------- */

export interface AcSizeResult {
  hp: number;
  watts: number;
  btu: number;
}

const AC_STEPS = [1, 1.5, 2, 2.5, 3, 5];

/** 房间面积 5–120 ㎡ → 建议匹数（约 14 ㎡/匹，取最接近档位）、制冷瓦与 BTU 粗估。 */
export function acSize(area: number): AcSizeResult {
  const sqm = requireAmount(area, 5, 120);
  const raw = sqm / 14;
  let hp = AC_STEPS[0];
  for (const step of AC_STEPS) {
    if (Math.abs(step - raw) < Math.abs(hp - raw)) hp = step;
  }
  if (raw > 5) hp = 5;
  return { hp, watts: Math.round(sqm * 150), btu: Math.round(sqm * 550) };
}

/* ---------- 瓷砖用量 ---------- */

export interface TileInput {
  length: number;
  width: number;
  tileW: number;
  tileH: number;
  waste: number;
}

export interface TileResult {
  area: number;
  pieces: number;
}

/** 房间长宽（米）与砖尺寸（厘米）、损耗（%）→ 面积与建议片数（向上取整，留 1e-9 余量）。 */
export function tileNeed(fields: TileInput): TileResult {
  const length = requireAmount(fields.length, 0.5, 80);
  const width = requireAmount(fields.width, 0.5, 80);
  const tileW = requireAmount(fields.tileW, 5, 120);
  const tileH = requireAmount(fields.tileH, 5, 120);
  const waste = requireAmount(fields.waste, 0, 30) / 100;
  const area = length * width;
  const tileArea = (tileW / 100) * (tileH / 100);
  return { area, pieces: Math.ceil((area / tileArea) * (1 + waste) - 1e-9) };
}

/* ---------- 食谱缩放 ---------- */

/** 材料文本中的数字按 目标份数 ÷ 原份数 等比缩放（保留最多 2 位小数）；份数 0.25–100。 */
export function scaleRecipe(text: string, from: number, to: number): string {
  const source = requireAmount(from, 0.25, 100);
  const target = requireAmount(to, 0.25, 100);
  const factor = target / source;
  const trimmed = text.trim();
  if (!trimmed) throw new Error("invalid");
  return trimmed.replace(/\d+(?:\.\d+)?/g, (match) => {
    const scaled = Number(match) * factor;
    if (!Number.isFinite(scaled)) return match;
    const rounded = Math.round(scaled * 100) / 100;
    return String(rounded);
  });
}

/* ---------- 体感温度（热指数） ---------- */

export type HeatBand = "caution" | "extreme" | "danger" | "extremeDanger";

export interface HeatIndexResult {
  hiC: number;
  hiF: number;
  band: HeatBand;
}

/** 常见 Rothfusz 热指数回归（气温 −20–55℃、湿度 10–100%），返回摄氏 / 华氏与提示档位。 */
export function heatIndex(tempC: number, humidity: number): HeatIndexResult {
  const t = requireAmount(tempC, -20, 55);
  const rh = requireAmount(humidity, 10, 100);
  const T = (t * 9) / 5 + 32;
  const simple = 0.5 * (T + 61 + (T - 68) * 1.2 + rh * 0.094);
  let hiF = (simple + T) / 2;
  if (hiF >= 80) {
    hiF =
      -42.379 +
      2.04901523 * T +
      10.14333127 * rh -
      0.22475541 * T * rh -
      0.00683783 * T * T -
      0.05481717 * rh * rh +
      0.00122874 * T * T * rh +
      0.00085282 * T * rh * rh -
      0.00000199 * T * T * rh * rh;
    if (rh < 13 && T >= 80 && T <= 112) {
      hiF -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    } else if (rh > 85 && T >= 80 && T <= 87) {
      hiF += ((rh - 85) / 10) * ((87 - T) / 5);
    }
  }
  const hiC = ((hiF - 32) * 5) / 9;
  let band: HeatBand = "caution";
  if (hiF >= 125) band = "extremeDanger";
  else if (hiF >= 103) band = "danger";
  else if (hiF >= 90) band = "extreme";
  return { hiC, hiF, band };
}

/* ---------- 风寒指数 ---------- */

export interface WindChillResult {
  feels: number;
  applicable: boolean;
}

/** 气温 −50–20℃、风速 0–150 km/h；气温 > 10℃ 或风速 < 4.8 km/h 时按气温显示（applicable=false）。 */
export function windChill(tempC: number, windKmh: number): WindChillResult {
  const t = requireAmount(tempC, -50, 20);
  const v = requireAmount(windKmh, 0, 150);
  if (t > 10 || v < 4.8) return { feels: t, applicable: false };
  const feels = 13.12 + 0.6215 * t - 11.37 * v ** 0.16 + 0.3965 * t * v ** 0.16;
  return { feels, applicable: true };
}

/* ---------- 露点温度 ---------- */

export interface DewPointResult {
  dew: number;
}

/** Magnus 近似：气温 −40–50℃、湿度 10–100% → 露点温度。 */
export function dewPoint(tempC: number, humidity: number): DewPointResult {
  const t = requireAmount(tempC, -40, 50);
  const rh = requireAmount(humidity, 10, 100);
  const a = 17.27;
  const b = 237.7;
  const gamma = Math.log(rh / 100) + (a * t) / (b + t);
  return { dew: (b * gamma) / (a - gamma) };
}

/* ---------- 存款目标 ---------- */

export interface MonthlyGoalInput {
  goal: number;
  months: number;
  rate: number;
}

export interface MonthlyGoalResult {
  payment: number;
  months: number;
  total: number;
}

/** 目标金额、月数、年利率（%）→ 每月定额（含按月复利）；年利率 0 时直接均摊。 */
export function monthlyGoal(fields: MonthlyGoalInput): MonthlyGoalResult {
  const goal = requireAmount(fields.goal, 1, 100_000_000);
  const months = Math.round(requireAmount(fields.months, 1, 600));
  const yearly = requireAmount(fields.rate, 0, 30);
  const r = yearly / 100 / 12;
  const payment = r === 0 ? goal / months : (goal * r) / ((1 + r) ** months - 1);
  return { payment, months, total: payment * months };
}
