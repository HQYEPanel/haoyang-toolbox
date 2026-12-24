/** 本地校验类纯函数：身份证、银行卡（Luhn）、统一社会信用代码、车牌、ISBN、VIN。全部离线，不查询任何档案。 */
import regions from "./idcard-regions.json";

const REGION_MAP = regions as Record<string, string>;

/* ---------- 身份证（GB 11643） ---------- */

const ID_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_CHECK = ["1", "0", "X", "9", "8", "7", "6", "5", "4", "3", "2"];

function regionLookup(code: string): string {
  return REGION_MAP[code] || REGION_MAP[`${code.slice(0, 4)}00`] || REGION_MAP[`${code.slice(0, 2)}0000`] || "";
}

function regionPath(code: string): string {
  const parts = [REGION_MAP[`${code.slice(0, 2)}0000`], REGION_MAP[`${code.slice(0, 4)}00`], REGION_MAP[code]].filter(Boolean);
  return [...new Set(parts)].join(" / ");
}

function idChecksum(id: string): string {
  const sum = ID_WEIGHTS.reduce((acc, weight, index) => acc + Number(id[index]) * weight, 0);
  return ID_CHECK[sum % 11];
}

function isRealYmd(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day, 12);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export interface IdCardInfo {
  valid: boolean;
  number: string;
  region: string;
  birthday: string;
  gender: "male" | "female" | "";
  checksum: boolean;
}

/** 解析 15 / 18 位身份证：校验位、地区码（GB/T 2260）与真实出生日期；不联网核验。 */
export function parseIdCard(raw: string): IdCardInfo {
  const id = raw.trim().toUpperCase();
  const empty: IdCardInfo = { valid: false, number: id, region: "", birthday: "", gender: "", checksum: false };
  if (/^\d{15}$/.test(id)) {
    const region = id.slice(0, 6);
    const yy = Number(id.slice(6, 8));
    // 15 位身份证只存在于 1985–1999 年，出生年份一律为 19xx
    const year = 1900 + yy;
    const month = Number(id.slice(8, 10));
    const day = Number(id.slice(10, 12));
    const birthday = `${year}-${id.slice(8, 10)}-${id.slice(10, 12)}`;
    const seq = Number(id.slice(14, 15));
    const validDate = isRealYmd(year, month, day);
    return {
      valid: validDate && Boolean(regionLookup(region)),
      number: id,
      region: regionPath(region),
      birthday,
      gender: seq % 2 === 1 ? "male" : "female",
      checksum: true,
    };
  }
  if (!/^\d{17}[\dX]$/.test(id)) return empty;
  const region = id.slice(0, 6);
  const year = Number(id.slice(6, 10));
  const month = Number(id.slice(10, 12));
  const day = Number(id.slice(12, 14));
  const birthday = `${id.slice(6, 10)}-${id.slice(10, 12)}-${id.slice(12, 14)}`;
  const seq = Number(id.slice(16, 17));
  const validDate = isRealYmd(year, month, day);
  const checkOk = idChecksum(id) === id[17];
  return {
    valid: validDate && checkOk && Boolean(regionLookup(region)),
    number: id,
    region: regionPath(region),
    birthday,
    gender: seq % 2 === 1 ? "male" : "female",
    checksum: checkOk,
  };
}

/* ---------- 银行卡（Luhn + 卡组织） ---------- */

export type CardBrand = "visa" | "mastercard" | "unionpay" | "amex" | "jcb" | "discover" | "diners" | "unknown";

export function luhnOk(number: string): boolean {
  if (!/^\d+$/.test(number)) return false;
  let sum = 0;
  let alt = false;
  for (let i = number.length - 1; i >= 0; i -= 1) {
    let n = Number(number[i]);
    if (!Number.isInteger(n)) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function cardBrand(number: string): CardBrand {
  if (/^4\d{12}(\d{3})?(\d{3})?$/.test(number)) return "visa";
  if (/^(5[1-5]\d{14}|2(2[2-9]\d{12}|[3-6]\d{13}|7[01]\d{12}|720\d{12}))$/.test(number)) return "mastercard";
  if (/^62\d{14,16}$/.test(number)) return "unionpay";
  if (/^3[47]\d{13}$/.test(number)) return "amex";
  if (/^35\d{14}$/.test(number)) return "jcb";
  if (/^(6011\d{12}|65\d{14})$/.test(number)) return "discover";
  if (/^3(0[0-5]|[68]\d)\d{11}$/.test(number)) return "diners";
  if (/^62\d+/.test(number)) return "unionpay";
  return "unknown";
}

export function parseBankCard(raw: string) {
  const number = raw.replace(/[\s-]/g, "");
  if (!/^\d{12,19}$/.test(number)) {
    return { valid: false, number, brand: "unknown" as CardBrand, length: number.length };
  }
  return { valid: luhnOk(number), number, brand: cardBrand(number), length: number.length };
}

/* ---------- 统一社会信用代码（GB 32100） ---------- */

const USCI_CHARS = "0123456789ABCDEFGHJKLMNPQRTUWXY";
const USCI_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];

export function usciCheck(code: string): { code: string; check: string; valid: boolean } {
  const raw = code.trim().toUpperCase();
  if (!/^[0-9A-HJ-NP-RTUW-Y]{18}$/.test(raw)) throw new Error("invalid");
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const index = USCI_CHARS.indexOf(raw[i]);
    if (index < 0) throw new Error("invalid");
    sum += index * USCI_WEIGHTS[i];
  }
  const check = USCI_CHARS[(31 - (sum % 31)) % 31];
  return { code: raw, check, valid: check === raw[17] };
}

/* ---------- 车牌（内地格式） ---------- */

const PLATE_PROV = "京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤川青藏琼宁";
const PLATE_LETTER = "[A-HJ-NP-Z]";
const PLATE_ALNUM = "[0-9A-HJ-NP-Z]";

export type PlateKind = "normal" | "newSmall" | "newLarge" | "hkmo";

export function plateCheck(raw: string): { plate: string; kind: PlateKind } {
  const plate = raw.replace(/[\s·•.-]/g, "").toUpperCase();
  if (!plate) throw new Error("empty");
  if (new RegExp(`^粤Z${PLATE_ALNUM}{4}[港澳]$`).test(plate)) return { plate, kind: "hkmo" };
  if (new RegExp(`^[${PLATE_PROV}]${PLATE_LETTER}[DF]${PLATE_ALNUM}{5}$`).test(plate)) return { plate, kind: "newSmall" };
  if (new RegExp(`^[${PLATE_PROV}]${PLATE_LETTER}${PLATE_ALNUM}{5}[DF]$`).test(plate)) return { plate, kind: "newLarge" };
  if (new RegExp(`^[${PLATE_PROV}]${PLATE_LETTER}${PLATE_ALNUM}{4}[0-9A-HJ-NP-Z挂学警港澳领试超]$`).test(plate)) {
    return { plate, kind: "normal" };
  }
  throw new Error("invalid");
}

/* ---------- ISBN-10 / ISBN-13 ---------- */

function isbnCompact(raw: string): string {
  return raw.replace(/[-\s]/g, "").toUpperCase();
}

function isbn13Check(body12: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  return String((10 - (sum % 10)) % 10);
}

function isbn10To13(isbn10: string): string {
  const body = `978${isbn10.slice(0, 9)}`;
  return `${body}${isbn13Check(body)}`;
}

export interface IsbnResult {
  kind: "isbn10" | "isbn13";
  compact: string;
  valid: boolean;
  check: string;
  isbn13: string;
}

export function checkIsbn(raw: string): IsbnResult {
  const compact = isbnCompact(raw);
  if (/^\d{9}[\dX]$/.test(compact)) {
    let sum = 0;
    for (let i = 0; i < 9; i += 1) sum += (10 - i) * Number(compact[i]);
    const expectedNum = (11 - (sum % 11)) % 11;
    const check = expectedNum === 10 ? "X" : String(expectedNum);
    return { kind: "isbn10", compact, valid: compact[9] === check, check, isbn13: isbn10To13(compact) };
  }
  if (/^\d{13}$/.test(compact)) {
    const check = isbn13Check(compact.slice(0, 12));
    return { kind: "isbn13", compact, valid: compact[12] === check, check, isbn13: compact };
  }
  throw new Error("invalid");
}

/* ---------- VIN（GB 16735，不含 I / O / Q） ---------- */

const VIN_LETTERS: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 6, R: 7,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

function vinValue(char: string): number | null {
  if (char >= "0" && char <= "9") return Number(char);
  const value = VIN_LETTERS[char];
  return value === undefined ? null : value;
}

export function checkVin(raw: string): { compact: string; valid: boolean; check: string; wmi: string } {
  const compact = raw.replace(/[\s-]/g, "").toUpperCase();
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(compact)) throw new Error("invalid");
  let sum = 0;
  for (let i = 0; i < 17; i += 1) {
    const value = vinValue(compact[i]);
    if (value === null) throw new Error("invalid");
    sum += value * VIN_WEIGHTS[i];
  }
  const remainder = sum % 11;
  const check = remainder === 10 ? "X" : String(remainder);
  return { compact, valid: compact[8] === check, check, wmi: compact.slice(0, 3) };
}
