/** MAC/OUI 前缀 → 网卡厂商（本地静态摘录，不联网）。 */

import data from "./mac-oui-data.json";

const OUI = data as Record<string, string>;

export function normalizeMac(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^0-9A-F]/g, "");
}

function groupHex(hex: string) {
  const parts = hex.match(/.{1,2}/g);
  return parts ? parts.join(":") : hex;
}

export function lookupMacVendor(raw: string): {
  mac: string;
  oui: string;
  vendor: string | null;
  formatted: string;
} {
  const hex = normalizeMac(raw);
  // 6 = OUI only, 12 = MAC-48, 16 = EUI-64 without separators
  if (hex.length !== 6 && hex.length !== 12 && hex.length !== 16) {
    throw new Error(hex.length < 6 ? "short" : "length");
  }
  const oui = hex.slice(0, 6);
  const body = hex.length >= 12 ? hex.slice(0, 12) : hex;
  const formatted = groupHex(body);
  return {
    mac: body,
    oui,
    vendor: OUI[oui] ?? null,
    formatted,
  };
}

/** 内置 OUI 条数。 */
export function ouiCount(): number {
  return Object.keys(OUI).length;
}
