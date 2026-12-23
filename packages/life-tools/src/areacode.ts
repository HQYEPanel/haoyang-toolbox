/** 中国大陆长途电话区号查询（区号 ↔ 城市名，本地静态数据）。 */

import raw from "./areacode-data.json";

// 公开长途区号表（源自 @province-city-china/district-code，MIT）

export type AreaRow = { name: string; code: string };

const ROWS = raw as AreaRow[];

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, "").toLowerCase();
}

function candidateCodes(digits: string) {
  const set = new Set<string>();
  if (!digits) return set;
  set.add(digits);
  if (!digits.startsWith("0")) set.add(`0${digits}`);
  if (digits.startsWith("0") && digits.length > 1) set.add(digits.slice(1));
  return set;
}

export type AreaCodeHit = {
  code: string;
  name: string;
};

export type AreaCodeResult = {
  ok: boolean;
  mode: "code" | "name" | "";
  query: string;
  primary: string;
  hits: AreaCodeHit[];
};

export function areaRowCount() {
  return ROWS.length;
}

export function lookupAreaCode(input: string): AreaCodeResult {
  const q = input.trim();
  if (!q) return { ok: false, mode: "", query: q, primary: "", hits: [] };

  const digits = q.replace(/\D/g, "");
  const looksLikeCode = Boolean(digits) && !/[\u4e00-\u9fffA-Za-z]/.test(q) && digits.length >= 2 && digits.length <= 4;

  if (looksLikeCode) {
    const codes = candidateCodes(digits);
    const hits = ROWS.filter((row) => codes.has(row.code)).map((row) => ({ code: row.code, name: row.name }));
    const unique = [...new Map(hits.map((hit) => [`${hit.code}:${hit.name}`, hit])).values()];
    return {
      ok: unique.length > 0,
      mode: "code",
      query: q,
      primary: unique[0]?.code ?? (digits.startsWith("0") ? digits : `0${digits}`),
      hits: unique,
    };
  }

  const needle = normalizeName(q);
  const hits = ROWS.filter((row) => normalizeName(row.name).includes(needle)).map((row) => ({
    code: row.code,
    name: row.name,
  }));
  return {
    ok: hits.length > 0,
    mode: "name",
    query: q,
    primary: hits[0]?.code ?? "",
    hits: hits.slice(0, 12),
  };
}
