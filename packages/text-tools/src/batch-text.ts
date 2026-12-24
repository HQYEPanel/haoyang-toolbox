/**
 * 文本批量生成（纯函数）：模板 + 变量取值列表做笛卡尔积，逐条替换 {变量}；内置 {序号} 按起始值与补零位数递增。
 * 变量定义每行一条：名称=值1,值2,值3（也支持中文逗号），# 开头为注释。
 */

export interface BatchVariable {
  name: string;
  values: string[];
}

export interface BatchParseResult {
  variables: BatchVariable[];
  errors: string[];
}

export interface BatchOptions {
  /** 序号起始值（默认 1） */
  start?: number;
  /** 序号补零位数（0–6，默认 0 不补零） */
  pad?: number;
  /** 组合数上限（默认 5000） */
  max?: number;
}

// 占位符同时支持英文花括号 {name} 与全角花括号 ｛name｝（方便直接粘贴文案示例）
const PLACEHOLDER_RE = /[{｛]([^{}｛｝\s]+)[}｝]/g;

/** 解析变量定义文本；格式错误、重名或没有取值的行按原样记录在 errors 中。 */
export function parseBatchVariables(input: string): BatchParseResult {
  const variables: BatchVariable[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const rawLine of input.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) {
      errors.push(line);
      continue;
    }
    const name = line.slice(0, eq).trim();
    const values = line
      .slice(eq + 1)
      .replace(/，/g, ",")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const unique = [...new Set(values)];
    if (!name || /[{}｛｝]/.test(name) || unique.length === 0 || seen.has(name)) {
      errors.push(line);
      continue;
    }
    seen.add(name);
    variables.push({ name, values: unique });
  }
  return { variables, errors };
}

/** 组合总数（变量为空时为 1）。 */
export function batchCombinationCount(variables: BatchVariable[]): number {
  return variables.reduce((total, item) => total * Math.max(1, item.values.length), 1);
}

/** 提取模板中出现的占位符名称（去重，保留出现顺序，包含内置的“序号”）。 */
export function extractTemplateVariables(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PLACEHOLDER_RE)) {
    const name = match[1]!;
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/** 按模板批量生成文本；组合数超过 max 抛 "toolarge"，模板或变量非法不抛错但保留未定义占位符。 */
export function generateBatch(template: string, variables: BatchVariable[], options: BatchOptions = {}): string[] {
  const max = clampInt(options.max, 5000, 1, 100000);
  const start = clampInt(options.start, 1, 0, 9_999_999);
  const pad = clampInt(options.pad, 0, 0, 6);
  const total = batchCombinationCount(variables);
  if (total > max) throw new Error("toolarge");
  const lines: string[] = [];
  const lengths = variables.map((item) => Math.max(1, item.values.length));
  for (let index = 0; index < total; index += 1) {
    const values = new Map<string, string>();
    let remainder = index;
    for (let i = variables.length - 1; i >= 0; i -= 1) {
      const len = lengths[i]!;
      const value = variables[i]!.values[remainder % len] ?? "";
      values.set(variables[i]!.name, value);
      remainder = Math.floor(remainder / len);
    }
    values.set("序号", String(start + index).padStart(pad, "0"));
    lines.push(
      template.replace(PLACEHOLDER_RE, (whole, name: string) => {
        const value = values.get(name);
        return value === undefined ? whole : value;
      }),
    );
  }
  return lines;
}
