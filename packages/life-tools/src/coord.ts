/** 经纬度十进制度 ↔ 度分秒（纯本地数学，纬度 ±90、经度 ±180）。 */

export type Hemi = "N" | "S" | "E" | "W";

export type Dms = {
  deg: number;
  min: number;
  sec: number;
  hemi?: Hemi;
};

function assertFinite(n: number, label: string): void {
  if (!Number.isFinite(n)) throw new Error(label);
}

/** 十进制度 → 度分秒（秒保留 3 位小数并逐级进位）。 */
export function decimalToDms(value: number, hemi?: Hemi): Dms {
  assertFinite(value, "invalid");
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  let min = Math.floor(minFloat);
  let sec = Math.round((minFloat - min) * 60 * 1000) / 1000;
  if (sec >= 60) {
    sec = 0;
    min += 1;
  }
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  return { deg: deg * sign, min, sec, hemi };
}

/** 度分秒 → 十进制度（deg 可为负，或用 hemi 指定半球）；分 / 秒必须落在 [0, 60)。 */
export function dmsToDecimal(dms: Dms): number {
  const { deg, min, sec, hemi } = dms;
  assertFinite(deg, "deg");
  assertFinite(min, "min");
  assertFinite(sec, "sec");
  if (min < 0 || min >= 60 || sec < 0 || sec >= 60) throw new Error("range");
  const abs = Math.abs(deg) + min / 60 + sec / 3600;
  const negativeZero = deg < 0 || Object.is(deg, -0);
  let signed = negativeZero ? -abs : abs;
  if (hemi === "S" || hemi === "W") signed = -Math.abs(abs);
  if (hemi === "N" || hemi === "E") signed = Math.abs(abs);
  return Math.round(signed * 1e8) / 1e8;
}

/** 格式化为 `39°54'15.12"N` 形式；未显式给 hemi 时按正负与 lat / lng 选 N / S / E / W。 */
export function formatDms(dms: Dms, kind: "lat" | "lng" = "lat"): string {
  const negative = dms.deg < 0 || Object.is(dms.deg, -0);
  const hemi = dms.hemi || (kind === "lat" ? (negative ? "S" : "N") : negative ? "W" : "E");
  const deg = Math.abs(Math.trunc(dms.deg));
  return `${deg}°${dms.min}'${dms.sec}"${hemi}`;
}

/** 解析 `39°54'15.12"N`、`39 54 15.12 N` 等文本；无法识别抛 "parse"。 */
export function parseDmsText(raw: string): Dms {
  const text = raw.trim().replace(/,/g, " ");
  const m = text.match(
    /^\s*(-?\d+(?:\.\d+)?)\s*[°º]?\s*(\d+(?:\.\d+)?)?\s*['′]?\s*(\d+(?:\.\d+)?)?\s*["″]?\s*([NnSsEeWw])?\s*$/,
  );
  if (!m) throw new Error("parse");
  const deg = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const sec = m[3] ? Number(m[3]) : 0;
  const hemi = m[4] ? (m[4].toUpperCase() as Hemi) : undefined;
  return { deg, min, sec, hemi };
}

/** 解析 `"39.9042, 116.4074"` 坐标对；数量不对、非数字或超出经纬度范围时抛错。 */
export function parsePair(raw: string): { lat: number; lng: number } {
  const parts = raw.trim().split(/[,;\s]+/).filter(Boolean);
  if (parts.length !== 2) throw new Error("pair");
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (![lat, lng].every(Number.isFinite)) throw new Error("pair");
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Error("range");
  return { lat, lng };
}
