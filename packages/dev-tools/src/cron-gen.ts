/** 用日常选项拼装五段 Cron 表达式（分钟 时 日 月 周）。 */

export const CRON_PRESETS = ["min", "min5", "hourly", "daily", "weekdays", "weekly", "monthly"] as const;
export type CronPreset = (typeof CRON_PRESETS)[number];

export interface CronGenOptions {
  preset: CronPreset;
  minute: number;
  hour: number;
  weekday: number;
  monthDay: number;
}

export interface CronGenFields {
  preset?: CronPreset;
  minute?: number;
  hour?: number;
  weekday?: number;
  monthDay?: number;
}

function clampInt(value: number | undefined, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** 生成五段 Cron；分 0–59、时 0–23、星期 0–6、日 1–31 越界会被夹取，未知 preset 抛 "invalid"。 */
export function buildCron(opts: Partial<CronGenOptions> = {}): string {
  const preset = opts.preset ?? "daily";
  const minute = clampInt(opts.minute, 0, 59);
  const hour = clampInt(opts.hour, 0, 23);
  const weekday = clampInt(opts.weekday, 0, 6);
  const monthDay = clampInt(opts.monthDay, 1, 31);
  switch (preset) {
    case "min":
      return "* * * * *";
    case "min5":
      return "*/5 * * * *";
    case "hourly":
      return `${minute} * * * *`;
    case "daily":
      return `${minute} ${hour} * * *`;
    case "weekdays":
      return `${minute} ${hour} * * 1-5`;
    case "weekly":
      return `${minute} ${hour} * * ${weekday}`;
    case "monthly":
      return `${minute} ${hour} ${monthDay} * *`;
    default:
      throw new Error("invalid");
  }
}
