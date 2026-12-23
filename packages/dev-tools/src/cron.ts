/** Cron 表达式：按指定时区（默认本机时区）计算接下来几次执行时间。 */
import { CronExpressionParser } from "cron-parser";

export function nextCronDates(expression: string, count = 10, timeZone?: string): Date[] {
  const expr = expression.trim();
  if (!expr) throw new Error("empty");
  const parsed = CronExpressionParser.parse(expr, {
    currentDate: new Date(),
    tz: timeZone,
  });
  const dates: Date[] = [];
  for (let i = 0; i < count; i += 1) {
    dates.push(parsed.next().toDate());
  }
  return dates;
}
