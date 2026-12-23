/** 中国大陆邮政编码查询（6 位邮编 ↔ 地区名，本地静态数据）。 */

import raw from "./postal-data.json";

// 区县代表邮编（源自 tombcato/china-zipcode-data，MIT）

export type PostalRow = { n: string; p: string; c: string; z: string };

const ROWS = raw as PostalRow[];

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, "").toLowerCase();
}

export type PostalHit = {
  zip: string;
  name: string;
  city: string;
  province: string;
};

export type PostalResult = {
  ok: boolean;
  mode: "zip" | "name" | "";
  query: string;
  primary: string;
  hits: PostalHit[];
};

function toHit(row: PostalRow): PostalHit {
  return { zip: row.z, name: row.n, city: row.c, province: row.p };
}

export function postalRowCount() {
  return ROWS.length;
}

export function lookupPostal(input: string): PostalResult {
  const q = input.trim();
  if (!q) return { ok: false, mode: "", query: q, primary: "", hits: [] };

  const digits = q.replace(/\D/g, "");
  if (/^\d{6}$/.test(digits) && !/[\u4e00-\u9fffA-Za-z]/.test(q.replace(/\s/g, ""))) {
    const hits = ROWS.filter((row) => row.z === digits).map(toHit);
    return {
      ok: hits.length > 0,
      mode: "zip",
      query: q,
      primary: digits,
      hits,
    };
  }

  const needle = normalizeName(q);
  if (needle.length < 2) {
    return { ok: false, mode: "name", query: q, primary: "", hits: [] };
  }

  const scored = ROWS.map((row) => {
    const label = normalizeName(`${row.p}${row.c}${row.n}`);
    const name = normalizeName(row.n);
    const city = normalizeName(row.c);
    let score = 0;
    if (name === needle || city === needle) score = 100;
    else if (name.startsWith(needle) || city.startsWith(needle)) score = 80;
    else if (name.includes(needle) || city.includes(needle)) score = 60;
    else if (label.includes(needle)) score = 40;
    return { row, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.row.z.localeCompare(b.row.z));

  const hits = scored.slice(0, 12).map((item) => toHit(item.row));
  return {
    ok: hits.length > 0,
    mode: "name",
    query: q,
    primary: hits[0]?.zip ?? "",
    hits,
  };
}
