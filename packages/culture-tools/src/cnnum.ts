/** 阿拉伯数字 ↔ 中文数字（万 / 亿以内，支持负数与常见口语写法「两」）。 */

const CN_DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const CN_VALUE: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
  百: 100,
  千: 1000,
  万: 10_000,
  亿: 100_000_000,
};

function sectionToChinese(n: number): string {
  const qian = Math.floor(n / 1000);
  const bai = Math.floor((n % 1000) / 100);
  const shi = Math.floor((n % 100) / 10);
  const ge = n % 10;
  let out = "";
  if (qian) out += CN_DIGITS[qian] + "千";
  if (bai) out += CN_DIGITS[bai] + "百";
  else if (qian && (shi || ge)) out += "零";
  if (shi) {
    out += (shi === 1 && !qian && !bai ? "" : CN_DIGITS[shi]) + "十";
  } else if ((qian || bai) && ge) {
    out += "零";
  }
  if (ge) out += CN_DIGITS[ge];
  return out;
}

/** 整数 → 中文数字（正负均可，|n| < 1 万亿，即最大 9999 亿 9999 万 9999）。 */
export function numberToChinese(n: number): string {
  if (!Number.isInteger(n) || Math.abs(n) > 999_999_999_999) throw new Error("invalid");
  if (n === 0) return "零";
  if (n < 0) return `负${numberToChinese(-n)}`;
  const yi = Math.floor(n / 100_000_000);
  const wan = Math.floor((n % 100_000_000) / 10_000);
  const ge = n % 10_000;
  let out = "";
  if (yi) out += sectionToChinese(yi) + "亿";
  if (wan) {
    if (yi && wan < 1000) out += "零";
    out += sectionToChinese(wan) + "万";
  } else if (yi && ge) {
    out += "零";
  }
  if (ge) {
    if ((yi || wan) && ge < 1000) out += "零";
    out += sectionToChinese(ge);
  }
  return out.replace(/零+/g, "零").replace(/零$/, "");
}

/** 中文数字 → 整数；也接受纯阿拉伯数字字符串。无法解析时抛错。 */
export function chineseToNumber(text: string): number {
  const raw = text.replace(/\s+/g, "").trim();
  if (!raw) throw new Error("empty");
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    if (!Number.isSafeInteger(n)) throw new Error("invalid");
    return n;
  }
  let negative = false;
  let body = raw.replace(/萬/g, "万").replace(/億/g, "亿").replace(/兩/g, "两");
  if (body.startsWith("负") || body.startsWith("負")) {
    negative = true;
    body = body.slice(1);
  }
  if (!body || !/^[零一二两三四五六七八九十百千万亿]+$/.test(body)) throw new Error("invalid");
  function parseChunk(chunk: string): number {
    if (!chunk) return 0;
    if (chunk === "十") return 10;
    let total = 0;
    let current = 0;
    for (const ch of chunk) {
      if (ch === "十" || ch === "百" || ch === "千") {
        total += (current || 1) * CN_VALUE[ch];
        current = 0;
      } else if (ch in CN_VALUE && CN_VALUE[ch] < 10) {
        current = CN_VALUE[ch];
      } else {
        throw new Error("invalid");
      }
    }
    return total + current;
  }
  const yiParts = body.split("亿");
  if (yiParts.length > 2) throw new Error("invalid");
  let value = 0;
  if (yiParts.length === 2) {
    value += parseChunk(yiParts[0] || "一") * 100_000_000;
    body = yiParts[1];
  } else {
    body = yiParts[0];
  }
  const wanParts = body.split("万");
  if (wanParts.length > 2) throw new Error("invalid");
  if (wanParts.length === 2) {
    value += parseChunk(wanParts[0] || "一") * 10_000;
    value += parseChunk(wanParts[1]);
  } else {
    value += parseChunk(wanParts[0]);
  }
  if (!Number.isSafeInteger(value)) throw new Error("invalid");
  return negative ? -value : value;
}
