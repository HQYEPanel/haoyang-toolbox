/**
 * 色盲色弱自测（纯函数）：用 5×7 点阵数字与相近亮度的红绿 / 黄蓝配色生成类石原氏色觉检查图，
 * 结果仅用于自测参考，不能替代医学诊断。
 */

export interface PlatePalette {
  id: string;
  fg: string;
  bg: string[];
}

export interface ColorDot {
  x: number;
  y: number;
  r: number;
  color: string;
  /** 是否属于数字区域（供测试与调试使用） */
  digit: boolean;
}

export interface PlateAnswerDetail {
  given: string;
  expected: string;
  ok: boolean;
}

export interface PlateScore {
  correct: number;
  total: number;
  details: PlateAnswerDetail[];
}

export const PLATE_PALETTES: PlatePalette[] = [
  { id: "red-green", fg: "#d64b32", bg: ["#9aa85c", "#a9b56d", "#8b9a4f"] },
  { id: "green-red", fg: "#7f9a3d", bg: ["#cc6a4c", "#d97f5e", "#bf5f42"] },
  { id: "orange-teal", fg: "#dd7f26", bg: ["#6f9a86", "#82ab98", "#5d8977"] },
  { id: "blue-purple", fg: "#3f79b8", bg: ["#a17fb0", "#b091bd", "#8f6ea2"] },
  { id: "yellow-blue", fg: "#dcb23e", bg: ["#7d9fb0", "#8fb1c1", "#6c8fa1"] },
  { id: "red-olive", fg: "#c4452f", bg: ["#8e9e62", "#9fae74", "#7e8f55"] },
];

const DIGITS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 把数字文本展开为点阵（5×7/位，位与位之间留 1 列空白）；非法字符忽略。 */
export function digitMask(text: string): { rows: number; cols: number; cells: boolean[][] } {
  const chars = [...text].filter((ch) => ch in DIGITS);
  const cols = chars.length === 0 ? 0 : chars.length * 5 + (chars.length - 1);
  const cells: boolean[][] = Array.from({ length: 7 }, () => new Array<boolean>(cols).fill(false));
  chars.forEach((ch, index) => {
    const glyph = DIGITS[ch]!;
    const offset = index * 6;
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        if (glyph[y]![x] === "1") cells[y]![offset + x] = true;
      }
    }
  });
  return { rows: 7, cols, cells };
}

export interface PlateOptions {
  /** 画布边长（像素，默认 220） */
  size?: number;
}

/** 生成一张色觉检查图的圆点列表；同一 seed / 数字 / 调色板结果确定。 */
export function generatePlate(seed: number, number: string, palette: PlatePalette, options: PlateOptions = {}): ColorDot[] {
  const size = Math.min(600, Math.max(120, Math.round(options.size ?? 220)));
  const rng = mulberry32(seed);
  const mask = digitMask(number);
  const margin = size * 0.055;
  // 数字点阵占画布中央约 62% 宽
  const cell = mask.cols > 0 ? Math.min((size * 0.62) / mask.cols, (size * 0.62) / 7) : size * 0.08;
  const maskW = mask.cols * cell;
  const maskH = 7 * cell;
  const maskX = (size - maskW) / 2;
  const maskY = (size - maskH) / 2;

  const gridN = 23;
  const span = size - margin * 2;
  const step = span / (gridN - 1);
  const baseR = step * 0.47;
  const dots: ColorDot[] = [];
  const noiseRng = mulberry32(seed ^ 0x5bd1e995);

  for (let gy = 0; gy < gridN; gy += 1) {
    for (let gx = 0; gx < gridN; gx += 1) {
      const x = margin + gx * step + (rng() - 0.5) * step * 0.42;
      const y = margin + gy * step + (rng() - 0.5) * step * 0.42;
      const r = Math.max(2, baseR * (0.82 + rng() * 0.3));
      const edge = x - r < 0 || y - r < 0 || x + r > size || y + r > size;
      if (edge) continue;
      let inDigit = false;
      const col = Math.floor((x - maskX) / cell);
      const row = Math.floor((y - maskY) / cell);
      if (col >= 0 && row >= 0 && col < mask.cols && row < 7 && mask.cells[row]?.[col]) inDigit = true;
      // 少量噪点：数字区域混入约 5% 背景色，背景区域混入约 2% 数字色
      if (inDigit && noiseRng() < 0.05) inDigit = false;
      else if (!inDigit && noiseRng() < 0.02) inDigit = true;
      const color = inDigit ? palette.fg : palette.bg[Math.floor(rng() * palette.bg.length) % palette.bg.length]!;
      dots.push({
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
        r: Math.round(r * 100) / 100,
        color,
        digit: inDigit,
      });
    }
  }
  return dots;
}

/** 规范化作答文本：全角数字转半角，去掉空格与非数字字符；无法识别返回空串。 */
export function normalizePlateAnswer(input: string): string {
  const half = input.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0));
  return half.replace(/[^0-9]/g, "");
}

/** 逐题比对作答（null 或空串视为看不清，计错）。 */
export function scorePlateTest(answers: (string | null)[], keys: string[]): PlateScore {
  const details: PlateAnswerDetail[] = keys.map((expected, index) => {
    const given = normalizePlateAnswer(answers[index] ?? "");
    return { given, expected, ok: given !== "" && given === expected };
  });
  return { correct: details.filter((item) => item.ok).length, total: keys.length, details };
}

export const PLATE_NUMBERS = ["12", "8", "6", "29", "57", "5", "3", "15", "74", "2", "97", "45"] as const;

/** 为一轮测试挑选题目与调色板（确定性由 seed 决定，seed 相同题目相同）。 */
export function pickPlateRound(seed: number, count = 6): { number: string; palette: PlatePalette; seed: number }[] {
  const rng = mulberry32(seed);
  const pool = [...PLATE_NUMBERS];
  const plates: { number: string; palette: PlatePalette; seed: number }[] = [];
  const n = Math.min(count, PLATE_PALETTES.length, pool.length);
  for (let i = 0; i < n; i += 1) {
    const index = Math.floor(rng() * pool.length) % pool.length;
    const number = pool.splice(index, 1)[0]!;
    plates.push({ number, palette: PLATE_PALETTES[i % PLATE_PALETTES.length]!, seed: Math.floor(rng() * 0xffffffff) });
  }
  return plates;
}
