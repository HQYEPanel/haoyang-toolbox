const DIGIT = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"] as const;

/**
 * 金额转人民币大写，例如 "1234.56" → "壹仟贰佰叁拾肆元伍角陆分"。
 * 出错时抛出 Error，message 为 "empty" | "invalid" | "tooBig"（整数部分超过 12 位）。
 */
export function toRmbUpper(raw: string): string {
  const text = raw.replace(/[,¥￥\s]/g, "").trim();
  if (!text) throw new Error("empty");
  const match = text.match(/^(-)?(\d+)(?:\.(\d+))?$/);
  if (!match) throw new Error("invalid");
  const negative = Boolean(match[1]);
  const intPart = (match[2] ?? "0").replace(/^0+(?=\d)/, "");
  if (intPart.length > 12) throw new Error("tooBig");
  const yuanRaw = Number(intPart);
  if (!Number.isSafeInteger(yuanRaw)) throw new Error("tooBig");
  const frac = ((match[3] ?? "") + "00").slice(0, 3);
  let fen = Math.round(Number(`0.${frac}`) * 100);
  let yuan = yuanRaw;
  if (fen >= 100) {
    yuan += 1;
    fen = 0;
    if (yuan > 999_999_999_999) throw new Error("tooBig");
  }
  const jiao = Math.floor(fen / 10);
  const leftoverFen = fen % 10;

  if (yuan === 0 && jiao === 0 && leftoverFen === 0) return "零元整";

  let body = integerPart(yuan) + "元";
  if (jiao === 0 && leftoverFen === 0) {
    body += "整";
  } else {
    if (jiao > 0) body += DIGIT[jiao] + "角";
    else if (yuan > 0 && leftoverFen > 0) body += "零";
    if (leftoverFen > 0) body += DIGIT[leftoverFen] + "分";
  }
  return (negative ? "负" : "") + body;
}

function integerPart(n: number): string {
  if (n === 0) return "零";
  const yi = Math.floor(n / 100_000_000);
  const wan = Math.floor((n % 100_000_000) / 10_000);
  const ge = n % 10_000;
  let out = "";
  if (yi) out += section(yi) + "亿";
  if (wan) {
    if (yi && wan < 1000) out += "零";
    out += section(wan) + "万";
  } else if (yi && ge) {
    out += "零";
  }
  if (ge) {
    if ((yi || wan) && ge < 1000) out += "零";
    out += section(ge);
  }
  return out.replace(/零+/g, "零").replace(/零$/, "");
}

function section(n: number): string {
  const qian = Math.floor(n / 1000);
  const bai = Math.floor((n % 1000) / 100);
  const shi = Math.floor((n % 100) / 10);
  const ge = n % 10;
  let s = "";
  if (qian) s += DIGIT[qian] + "仟";
  if (bai) s += DIGIT[bai] + "佰";
  else if (qian && (shi || ge)) s += "零";
  if (shi) {
    s += DIGIT[shi] + "拾";
  } else if (bai && ge) {
    s += "零";
  }
  if (ge) s += DIGIT[ge];
  return s;
}
