import regions from "./idcard-regions.json";

/** GB/T 2260-style 6-digit 行政区划代码 — reuses idcard-regions dataset. */

const MAP = regions as Record<string, string>;

export type AdcodeHit = {
  code: string;
  name: string;
  path: string;
  level: "province" | "city" | "district";
};

export type AdcodeResult = {
  ok: boolean;
  mode: "code" | "name" | "";
  query: string;
  hits: AdcodeHit[];
};

export const ADCODE_COUNT = Object.keys(MAP).length;

function levelOf(code: string): AdcodeHit["level"] {
  if (code.endsWith("0000")) return "province";
  if (code.endsWith("00")) return "city";
  return "district";
}

function pathOf(code: string) {
  const parts = [MAP[`${code.slice(0, 2)}0000`], MAP[`${code.slice(0, 4)}00`], MAP[code]].filter(Boolean);
  return [...new Set(parts)].join(" / ");
}

function hit(code: string): AdcodeHit | null {
  const name = MAP[code];
  if (!name) return null;
  return { code, name, path: pathOf(code), level: levelOf(code) };
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, "").toLowerCase();
}

export function lookupAdcode(input: string, limit = 20): AdcodeResult {
  const q = input.trim();
  if (!q) return { ok: false, mode: "", query: q, hits: [] };

  const digits = q.replace(/\D/g, "");
  const looksLikeCode = Boolean(digits) && !/[\u4e00-\u9fffA-Za-z]/.test(q) && digits.length >= 2 && digits.length <= 6;

  if (looksLikeCode) {
    const padded =
      digits.length === 2 ? `${digits}0000` : digits.length === 4 ? `${digits}00` : digits.length === 6 ? digits : digits;
    const exact = hit(padded);
    const hits: AdcodeHit[] = [];
    if (exact) hits.push(exact);
    // Also list children when querying province/city
    if (digits.length <= 4 || padded.endsWith("00")) {
      const prefix = padded.slice(0, digits.length <= 2 ? 2 : 4);
      for (const code of Object.keys(MAP)) {
        if (!code.startsWith(prefix) || code === padded) continue;
        if (digits.length <= 2 && !code.endsWith("00")) continue; // province → cities only
        if (digits.length === 4 && code.endsWith("00")) continue; // city → districts
        const row = hit(code);
        if (row) hits.push(row);
        if (hits.length >= limit) break;
      }
    }
    // partial 6-digit prefix search
    if (!hits.length && digits.length >= 3) {
      for (const code of Object.keys(MAP)) {
        if (!code.startsWith(digits)) continue;
        const row = hit(code);
        if (row) hits.push(row);
        if (hits.length >= limit) break;
      }
    }
    return { ok: hits.length > 0, mode: "code", query: q, hits: hits.slice(0, limit) };
  }

  const needle = normalizeName(q);
  const scored: { row: AdcodeHit; score: number }[] = [];
  for (const [code, name] of Object.entries(MAP)) {
    const n = normalizeName(name);
    let score = 0;
    if (n === needle) score = 100;
    else if (n.startsWith(needle)) score = 80;
    else if (n.includes(needle)) score = 50;
    if (score > 0) {
      const row = hit(code);
      if (row) scored.push({ row, score });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.row.code.localeCompare(b.row.code));
  const hits = scored.slice(0, limit).map((s) => s.row);
  return { ok: hits.length > 0, mode: "name", query: q, hits };
}
