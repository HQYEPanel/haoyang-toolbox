/** 经济补偿金（劳动合同法常见口径简化估算）— 非法律意见；违法解除 2N、医疗期、竞业限制等未覆盖。 */

export type BuqiMode = "n" | "n1";

export type BuqiInput = {
  /** 工作年限，可为小数（如 5.5 年） */
  years: number;
  monthlyWage: number;
  mode: BuqiMode;
  /** 是否启用高收入封顶简化：年限 ≤ 12，月工资 ≤ 3× 社平 */
  highIncomeCap?: boolean;
  /** 当地社平工资（元/月），仅封顶开启时使用 */
  socialAverage?: number;
};

export type BuqiResult = {
  mode: BuqiMode;
  yearsRaw: number;
  /** 折算后的 N（月数，经半年规则与可选 12 年封顶） */
  nMonths: number;
  monthlyWageUsed: number;
  monthlyWageRaw: number;
  /** 补偿月数（N 或 N+1） */
  multiplier: number;
  compensation: number;
  cappedYears: boolean;
  cappedWage: boolean;
};

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 连续工作年限 → N 个月：整年 + 余下 ≥6 个月计 1 个月、<6 个月计 0.5 个月。 */
export function serviceToN(years: number): number {
  const y = Number(years);
  if (!Number.isFinite(y) || y < 0) throw new Error("invalid");
  if (y === 0) return 0;
  const whole = Math.floor(y + 1e-9);
  const frac = y - whole;
  const monthsLeftover = frac * 12;
  let extra = 0;
  if (monthsLeftover >= 6 - 1e-6) extra = 1;
  else if (monthsLeftover > 1e-6) extra = 0.5;
  if (Math.abs(frac) < 1e-9) return whole;
  return whole + extra;
}

/** 计算经济补偿金估算值；年限 0–60、月工资 ≥ 0，非法输入抛 "invalid"。 */
export function calcBuqi(input: BuqiInput): BuqiResult {
  const yearsRaw = Number(input.years);
  const monthlyWageRaw = Number(input.monthlyWage);
  if (![yearsRaw, monthlyWageRaw].every((n) => Number.isFinite(n))) throw new Error("invalid");
  if (yearsRaw < 0 || yearsRaw > 60) throw new Error("invalid");
  if (monthlyWageRaw < 0) throw new Error("invalid");
  if (input.mode !== "n" && input.mode !== "n1") throw new Error("invalid");

  let nMonths = serviceToN(yearsRaw);
  let cappedYears = false;
  if (input.highIncomeCap && nMonths > 12) {
    nMonths = 12;
    cappedYears = true;
  }

  let monthlyWageUsed = money(monthlyWageRaw);
  let cappedWage = false;
  if (input.highIncomeCap && input.socialAverage != null) {
    const avg = Number(input.socialAverage);
    if (!Number.isFinite(avg) || avg < 0) throw new Error("invalid");
    const cap = money(avg * 3);
    if (monthlyWageUsed > cap) {
      monthlyWageUsed = cap;
      cappedWage = true;
    }
  }

  const multiplier = input.mode === "n1" ? nMonths + 1 : nMonths;
  return {
    mode: input.mode,
    yearsRaw,
    nMonths,
    monthlyWageUsed,
    monthlyWageRaw: money(monthlyWageRaw),
    multiplier,
    compensation: money(monthlyWageUsed * multiplier),
    cappedYears,
    cappedWage,
  };
}
