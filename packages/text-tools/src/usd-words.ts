/**
 * 美元金额英文大写（纯函数）：把金额转为支票常用的英文大写写法，支持两种格式：
 * - checkText：… DOLLARS AND FORTY-FIVE CENTS（美分也用单词）
 * - fractionText：… AND 45/100 DOLLARS（支票分数写法）
 * 金额上限 999,999,999,999,999.99（约 1000 万亿美元），小数超过两位按四舍五入处理。
 */

const ONES = [
  "ZERO",
  "ONE",
  "TWO",
  "THREE",
  "FOUR",
  "FIVE",
  "SIX",
  "SEVEN",
  "EIGHT",
  "NINE",
  "TEN",
  "ELEVEN",
  "TWELVE",
  "THIRTEEN",
  "FOURTEEN",
  "FIFTEEN",
  "SIXTEEN",
  "SEVENTEEN",
  "EIGHTEEN",
  "NINETEEN",
];
const TENS = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY"];
const SCALES = ["", "THOUSAND", "MILLION", "BILLION", "TRILLION"];
const MAX_DOLLARS = 999_999_999_999_999n;

function underThousand(value: number): string {
  if (value === 0) return "";
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  if (hundreds > 0) parts.push(`${ONES[hundreds]} HUNDRED`);
  if (rest > 0) {
    if (rest < 20) parts.push(ONES[rest]!);
    else {
      const ten = Math.floor(rest / 10);
      const one = rest % 10;
      parts.push(one === 0 ? TENS[ten]! : `${TENS[ten]}-${ONES[one]}`);
    }
  }
  return parts.join(" ");
}

/** 正整数转英文单词（0 → "ZERO"）；超出 999 万亿或非安全整数范围抛 "toolarge"。 */
export function integerToWords(value: number | bigint): string {
  if (typeof value === "number" && (!Number.isFinite(value) || value < 0)) throw new Error("amount");
  let n = typeof value === "bigint" ? value : BigInt(Math.trunc(value));
  if (n < 0n) throw new Error("amount");
  if (n > MAX_DOLLARS) throw new Error("toolarge");
  if (n === 0n) return "ZERO";
  const chunks: number[] = [];
  while (n > 0n) {
    chunks.push(Number(n % 1000n));
    n /= 1000n;
  }
  const parts: string[] = [];
  for (let i = chunks.length - 1; i >= 0; i -= 1) {
    const chunk = chunks[i]!;
    if (chunk === 0) continue;
    const words = underThousand(chunk);
    const scale = SCALES[i] ?? "";
    parts.push(scale ? `${words} ${scale}` : words);
  }
  return parts.join(" ");
}

export interface UsdWordsResult {
  /** 整数美元部分（number） */
  dollars: number;
  /** 美分 0–99 */
  cents: number;
  dollarWords: string;
  /** … DOLLARS AND FORTY-FIVE CENTS */
  checkText: string;
  /** … AND 45/100 DOLLARS */
  fractionText: string;
}

/** 解析金额字符串（允许 $、千分位逗号与空格），返回整数美元与美分（BigInt 运算避免浮点误差）。 */
function parseAmount(input: string | number): { dollars: bigint; cents: number } {
  let raw = typeof input === "number" ? (Number.isFinite(input) ? String(input) : "") : input;
  raw = raw.trim().replace(/[$,\s]/g, "");
  // 接受 12、12.5、12.、.5 这几种常见写法
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(raw)) throw new Error("amount");
  const [rawInt = "0", fracPart = ""] = raw.split(".");
  const intPart = (rawInt || "0").replace(/^0+(?=\d)/, "");
  if (intPart.length > 15) throw new Error("toolarge");
  let dollars = BigInt(intPart);
  let cents = 0;
  if (fracPart.length <= 2) {
    cents = fracPart === "" ? 0 : Number(fracPart.padEnd(2, "0"));
  } else {
    cents = Number(fracPart.slice(0, 2));
    if (Number(fracPart[2]) >= 5) cents += 1;
    if (cents >= 100) {
      cents -= 100;
      dollars += 1n;
    }
  }
  if (dollars > MAX_DOLLARS) throw new Error("toolarge");
  return { dollars, cents };
}

/** 金额转英文大写；非法金额抛 "amount"，超出上限抛 "toolarge"。 */
export function usdToWords(input: string | number): UsdWordsResult {
  const { dollars, cents } = parseAmount(input);
  const dollarWords = integerToWords(dollars);
  const dollarUnit = dollars === 1n ? "DOLLAR" : "DOLLARS";
  const centUnit = cents === 1 ? "CENT" : "CENTS";
  const checkText =
    cents === 0
      ? `${dollarWords} ${dollarUnit} AND NO CENTS`
      : `${dollarWords} ${dollarUnit} AND ${integerToWords(cents)} ${centUnit}`;
  const fractionText = `${dollarWords} AND ${String(cents).padStart(2, "0")}/100 ${dollarUnit}`;
  return {
    dollars: Number(dollars),
    cents,
    dollarWords,
    checkText,
    fractionText,
  };
}
