/**
 * 质粒图谱绘制与解析（纯函数）：
 * - 序列归一化：可含 FASTA 头与空白/数字，小写转大写、U 按 T 处理，只接受 A/C/G/T；
 * - 内置 2400 bp 示例质粒序列（确定性线性同余序列 + 4 个插入位点）与默认注释；
 * - 限制性内切酶扫描：环状序列，支持回文酶单链识别与非回文酶双链识别（位置为正义链 1 起坐标）；
 * - 注释行格式：`名称 起始 结束 [+|-]`（1 起闭区间；结束小于起始表示跨原点），检查重叠与重复名。
 */

export interface Feature {
  name: string;
  /** 1 起起始坐标（含） */
  start: number;
  /** 1 起结束坐标（含），可小于 start 表示跨原点 */
  end: number;
  strand: "+" | "-";
  /** 特征长度（bp，含首尾） */
  length: number;
  /** 是否跨越序列原点（end < start） */
  wraps: boolean;
}

export interface FeatureError {
  /** 1 起行号（相对注释文本） */
  line: number;
  code: "format" | "name" | "range" | "strand" | "duplicate" | "tooMany";
}

export interface FeatureParseResult {
  features: Feature[];
  errors: FeatureError[];
}

export interface EnzymeSite {
  enzyme: string;
  /** 识别序列在正义链上的起始坐标（1 起） */
  position: number;
  strand: "+" | "-";
  /** 识别序列（正义链写法） */
  motif: string;
}

export interface FeatureOverlap {
  a: string;
  b: string;
}

export interface PlasmidAnalysis {
  sequence: string;
  length: number;
  gcPercent: number;
  features: Feature[];
  featureErrors: FeatureError[];
  overlaps: FeatureOverlap[];
  sites: EnzymeSite[];
}

export interface EnzymeDef {
  name: string;
  /** 识别序列（正义链 5'→3'） */
  site: string;
}

export const ENZYME_LIST: readonly EnzymeDef[] = [
  { name: "EcoRI", site: "GAATTC" },
  { name: "BamHI", site: "GGATCC" },
  { name: "HindIII", site: "AAGCTT" },
  { name: "XhoI", site: "CTCGAG" },
  { name: "PstI", site: "CTGCAG" },
  { name: "SalI", site: "GTCGAC" },
  { name: "KpnI", site: "GGTACC" },
  { name: "NdeI", site: "CATATG" },
  { name: "XbaI", site: "TCTAGA" },
  { name: "SacI", site: "GAGCTC" },
  { name: "SmaI", site: "CCCGGG" },
  { name: "BsaI", site: "GGTCTC" },
];

export const SAMPLE_PLASMID_LENGTH = 2400;
export const SAMPLE_PLASMID_NAME = "pHaoyang-Demo";
export const MIN_PLASMID_LENGTH = 10;
export const MAX_PLASMID_LENGTH = 100000;
export const MAX_FEATURES = 200;

/** 默认注释（跨原点 ori 2300 → 340 展示回绕）。 */
export const SAMPLE_PLASMID_FEATURES = ["promoter 480 620 +", "MCS 880 960 +", "AmpR 1400 2250 -", "ori 2300 340 +"].join("\n");

const COMPLEMENT: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };

/** 反向互补序列。 */
export function dnaReverseComplement(sequence: string): string {
  let out = "";
  for (let i = sequence.length - 1; i >= 0; i -= 1) {
    const base = sequence[i] ?? "";
    out += COMPLEMENT[base] ?? base;
  }
  return out;
}

/** 归一化 DNA 文本：去 FASTA 头/空白/数字，小写转大写，U → T；非法字符抛 "invalid"。 */
export function normalizeDna(text: string): string {
  const lines = text.split(/\r?\n/);
  const body = lines.filter((line) => !line.trim().startsWith(">")).join("");
  let out = "";
  for (const ch of body) {
    if (/\s/.test(ch) || (ch >= "0" && ch <= "9")) continue;
    const upper = ch.toUpperCase();
    if (upper === "A" || upper === "C" || upper === "G" || upper === "T") out += upper;
    else if (upper === "U") out += "T";
    else throw new Error("invalid");
  }
  if (!out) throw new Error("empty");
  return out;
}

/** 内置示例质粒序列（确定性，2400 bp，含 EcoRI/BamHI/HindIII/XhoI 插入位点）。 */
export function samplePlasmidSequence(): string {
  const chars: string[] = [];
  let seed = 1234567;
  const alphabet = "ACGT";
  for (let i = 0; i < SAMPLE_PLASMID_LENGTH; i += 1) {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    chars.push(alphabet[(seed >>> 16) & 3] as string);
  }
  const inserts: [number, string][] = [
    [299, "GAATTC"],
    [899, "GGATCC"],
    [1499, "AAGCTT"],
    [1999, "CTCGAG"],
  ];
  for (const [offset, motif] of inserts) {
    for (let k = 0; k < motif.length; k += 1) chars[offset + k] = motif[k] as string;
  }
  return chars.join("");
}

/** GC 含量百分比（0–100）。空序列抛 "empty"。 */
export function gcContent(sequence: string): number {
  if (!sequence) throw new Error("empty");
  let gc = 0;
  for (const ch of sequence) if (ch === "G" || ch === "C") gc += 1;
  return (gc / sequence.length) * 100;
}

/** 扫描环状序列上的限制性内切酶位点（含跨原点匹配），按位置、酶名、链排序。 */
export function findEnzymeSites(sequence: string, enzymes: readonly EnzymeDef[] = ENZYME_LIST): EnzymeSite[] {
  const length = sequence.length;
  if (length === 0) return [];
  const sites: EnzymeSite[] = [];
  for (const enzyme of enzymes) {
    const motif = enzyme.site.toUpperCase();
    const width = motif.length;
    if (width === 0 || width > length) continue;
    const reverse = dnaReverseComplement(motif);
    const palindromic = reverse === motif;
    for (let offset = 0; offset < length; offset += 1) {
      let plusMatch = true;
      let minusMatch = !palindromic;
      for (let k = 0; k < width && (plusMatch || minusMatch); k += 1) {
        const base = sequence[(offset + k) % length];
        if (base !== motif[k]) plusMatch = false;
        if (base !== reverse[k]) minusMatch = false;
      }
      if (plusMatch) sites.push({ enzyme: enzyme.name, position: offset + 1, strand: "+", motif });
      else if (minusMatch) sites.push({ enzyme: enzyme.name, position: offset + 1, strand: "-", motif });
    }
  }
  sites.sort((a, b) => a.position - b.position || a.enzyme.localeCompare(b.enzyme) || a.strand.localeCompare(b.strand));
  return sites;
}

/**
 * 解析注释文本。每行：`名称 起始 结束 [方向]`；空行与 # 开头行忽略；错误行跳过并记录。
 * 超过 MAX_FEATURES 行时后续记录 tooMany 错误。
 */
export function parseFeatures(text: string, length: number): FeatureParseResult {
  const features: Feature[] = [];
  const errors: FeatureError[] = [];
  if (!Number.isInteger(length) || length <= 0) throw new Error("input");
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const lineNo = index + 1;
    const raw = (lines[index] ?? "").trim();
    if (!raw || raw.startsWith("#")) continue;
    if (features.length >= MAX_FEATURES) {
      errors.push({ line: lineNo, code: "tooMany" });
      continue;
    }
    const tokens = raw.split(/[\s,;]+/).filter(Boolean);
    if (tokens.length < 3 || tokens.length > 4) {
      errors.push({ line: lineNo, code: "format" });
      continue;
    }
    const name = tokens[0] as string;
    if (!name || name.length > 40) {
      errors.push({ line: lineNo, code: "name" });
      continue;
    }
    if (seen.has(name)) {
      errors.push({ line: lineNo, code: "duplicate" });
      continue;
    }
    const start = Number(tokens[1]);
    const end = Number(tokens[2]);
    if (!Number.isInteger(start) || !Number.isInteger(end)) {
      errors.push({ line: lineNo, code: "range" });
      continue;
    }
    if (start < 1 || start > length || end < 1 || end > length) {
      errors.push({ line: lineNo, code: "range" });
      continue;
    }
    let strand: "+" | "-" = "+";
    if (tokens.length === 4) {
      const token = tokens[3];
      if (token === "+" || token === "-" || token === "1" || token === "-1") {
        strand = token === "-" || token === "-1" ? "-" : "+";
      } else {
        errors.push({ line: lineNo, code: "strand" });
        continue;
      }
    }
    const wraps = end < start;
    const featureLength = wraps ? length - start + 1 + end : end - start + 1;
    seen.add(name);
    features.push({ name, start, end, strand, length: featureLength, wraps });
  }
  return { features, errors };
}

/** 把特征拆成 1–2 个线性区间 [s, e]（闭区间，1 起）。 */
function featureIntervals(feature: Feature, total: number): [number, number][] {
  if (feature.end >= feature.start) return [[feature.start, feature.end]];
  return [
    [feature.start, total],
    [1, feature.end],
  ];
}

/** 找出互相重叠的特征对（共享端点也算重叠）。 */
export function featureOverlaps(features: readonly Feature[], total: number): FeatureOverlap[] {
  const overlaps: FeatureOverlap[] = [];
  const ranges = features.map((feature) => featureIntervals(feature, total));
  for (let i = 0; i < features.length; i += 1) {
    for (let j = i + 1; j < features.length; j += 1) {
      const a = ranges[i] as [number, number][];
      const b = ranges[j] as [number, number][];
      const hit = a.some(([a1, a2]) => b.some(([b1, b2]) => a1 <= b2 && b1 <= a2));
      if (hit) overlaps.push({ a: features[i]!.name, b: features[j]!.name });
    }
  }
  return overlaps;
}

/**
 * 完整分析：归一化序列 → 限制酶位点 → 注释解析 → 重叠检查。
 * 序列为空抛 "empty"，含非法字符抛 "invalid"，长度超出 10–100000 抛 "toolarge"。
 */
export function analyzePlasmid(sequenceText: string, featuresText: string, enzymes: readonly EnzymeDef[] = ENZYME_LIST): PlasmidAnalysis {
  const sequence = normalizeDna(sequenceText);
  if (sequence.length < MIN_PLASMID_LENGTH || sequence.length > MAX_PLASMID_LENGTH) throw new Error("toolarge");
  const parsed = parseFeatures(featuresText, sequence.length);
  return {
    sequence,
    length: sequence.length,
    gcPercent: gcContent(sequence),
    features: parsed.features,
    featureErrors: parsed.errors,
    overlaps: featureOverlaps(parsed.features, sequence.length),
    sites: findEnzymeSites(sequence, enzymes),
  };
}

/** 供画图使用：环形坐标角度（0 在顶部，顺时针递增），返回弧度。 */
export function positionAngle(position: number, length: number): number {
  if (length <= 0) return 0;
  return ((position - 1) / length) * Math.PI * 2 - Math.PI / 2;
}
