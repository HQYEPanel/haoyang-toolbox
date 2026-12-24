/** 统计计算（纯函数）：解析一列数字并计算总和、平均数、中位数、四分位数、极差、样本方差与标准差。 */

export interface NumberListParse {
  values: number[];
  invalid: string[];
}

/** 把全角数字与全角小数点转成半角。 */
function normalizeFullWidth(text: string): string {
  return text.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).replace(/．/g, ".");
}

/** 解析以空白、逗号、中文逗号或分号分隔的数字列表（兼容全角数字）；无法识别的片段收入 invalid。 */
export function parseNumberList(input: string): NumberListParse {
  const values: number[] = [];
  const invalid: string[] = [];
  for (const token of input.split(/[\s,，;；]+/).filter(Boolean)) {
    const value = Number(normalizeFullWidth(token));
    if (Number.isFinite(value)) values.push(value);
    else invalid.push(token);
  }
  return { values, invalid };
}

export interface StatsResult {
  count: number;
  sum: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  range: number;
  /** 样本方差（除以 n−1；仅 1 个数时为 0） */
  variance: number;
  stdDev: number;
  /** 下四分位数（较小一半的中位数） */
  q1: number;
  /** 上四分位数（较大一半的中位数） */
  q3: number;
}

function median(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** 计算统计量；空数组抛 "empty"，含非有限数抛 "invalid"。 */
export function computeStats(values: number[]): StatsResult {
  if (values.length === 0) throw new Error("empty");
  if (values.some((value) => !Number.isFinite(value))) throw new Error("invalid");
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const sum = sorted.reduce((acc, value) => acc + value, 0);
  const mean = sum / count;
  const medianValue = median(sorted);
  const variance = count > 1 ? sorted.reduce((acc, value) => acc + (value - mean) ** 2, 0) / (count - 1) : 0;
  const mid = Math.floor(count / 2);
  const lower = sorted.slice(0, mid);
  const upper = count % 2 === 1 ? sorted.slice(mid + 1) : sorted.slice(mid);
  return {
    count,
    sum,
    mean,
    median: medianValue,
    min: sorted[0]!,
    max: sorted[count - 1]!,
    range: sorted[count - 1]! - sorted[0]!,
    variance,
    stdDev: Math.sqrt(variance),
    q1: lower.length > 0 ? median(lower) : sorted[0]!,
    q3: upper.length > 0 ? median(upper) : sorted[count - 1]!,
  };
}
