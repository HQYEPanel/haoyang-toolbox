/** 计时与噪声小工具、打字测速、转盘辅助的纯函数集合。 */

/* ---------- 背景噪声 ---------- */

export const NOISE_KINDS = ["white", "pink", "brown", "rain", "fan"] as const;
export type NoiseKind = (typeof NOISE_KINDS)[number];

/** 白噪声：独立均匀随机样本（-1..1）。 */
export function fillWhite(out: Float32Array): void {
  for (let i = 0; i < out.length; i += 1) out[i] = Math.random() * 2 - 1;
}

/** 粉噪声：Paul Kellet 近似滤波，能量随频率下降。 */
export function fillPink(out: Float32Array): void {
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < out.length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
}

/** 棕噪声：随机游走并放大后夹取到 -1..1。 */
export function fillBrown(out: Float32Array): void {
  let last = 0;
  for (let i = 0; i < out.length; i += 1) {
    last += (Math.random() * 2 - 1) * 0.02;
    last = Math.max(-1, Math.min(1, last));
    out[i] = Math.max(-1, Math.min(1, last * 3.5));
  }
}

/* ---------- 打字测速 ---------- */

export interface TypingScore {
  /** 每分钟字符数 */
  cpm: number;
  /** 每分钟词数（按 5 字符 1 词） */
  wpm: number;
  /** 准确率 0–100（未输入时为 100） */
  acc: number;
  done: boolean;
}

/** 对照原文统计已输入字符的速度与逐位准确率；用时至少按 250ms 计，避免除零。 */
export function typingScore(target: string, typed: string, ms: number): TypingScore {
  const len = typed.length;
  let correct = 0;
  for (let i = 0; i < len; i += 1) {
    if (typed[i] === target[i]) correct += 1;
  }
  const minutes = Math.max(ms, 250) / 60_000;
  return {
    cpm: Math.round(len / minutes),
    wpm: Math.round(len / 5 / minutes),
    acc: len ? Math.round((correct / len) * 100) : 100,
    done: typed === target,
  };
}

/* ---------- 转盘 ---------- */

export const WHEEL_COLORS = ["#16baaa", "#0f766e", "#5eead4", "#134e4a", "#2dd4bf", "#115e59"];

/** 按行拆分名单：去首尾空白、丢弃空行。 */
export function splitNameLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** 顺时针旋转角度（度）下指针（正上方）指向的扇区下标；无候选项返回 0。 */
export function wheelIndex(rotation: number, count: number): number {
  if (count < 1) return 0;
  const slice = 360 / count;
  const pos = (360 - (((rotation % 360) + 360) % 360)) % 360;
  return Math.min(count - 1, Math.floor(pos / slice));
}

/** 缓出三次曲线，用于转盘减速。 */
export function easeOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/* ---------- 秒表 ---------- */

/** 毫秒 → `mm:ss.cc`（不足 1 小时）或 `h:mm:ss.cc`；负数按 0。 */
export function formatStopwatch(ms: number): string {
  const clamped = Math.max(0, ms);
  const cs = Math.floor(clamped / 10) % 100;
  const seconds = Math.floor(clamped / 1000) % 60;
  const minutes = Math.floor(clamped / 60000) % 60;
  const hours = Math.floor(clamped / 3600000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}.${pad(cs)}` : `${pad(minutes)}:${pad(seconds)}.${pad(cs)}`;
}
