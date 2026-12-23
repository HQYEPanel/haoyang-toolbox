/** 快递单号规则识别（纯本地规则，只猜承运商，不查询物流轨迹）。 */

export type CarrierMatch = {
  id: string;
  nameKey: string;
  confidence: "high" | "medium" | "low";
  noteKey?: string;
};

export type ExpressIdResult = {
  number: string;
  matches: CarrierMatch[];
};

type Rule = {
  id: string;
  nameKey: string;
  confidence: "high" | "medium" | "low";
  noteKey?: string;
  test: (n: string) => boolean;
};

/** 本地单号规则（不联网、不查轨迹，也不是官方接口）；同一单号可能命中多家。 */
const RULES: Rule[] = [
  { id: "sf", nameKey: "sf", confidence: "high", test: (n) => /^SF[A-Z0-9]{10,18}$/i.test(n) },
  { id: "jd", nameKey: "jd", confidence: "high", test: (n) => /^JD[A-Z0-9]{8,20}$/i.test(n) },
  { id: "yt", nameKey: "yt", confidence: "high", test: (n) => /^(YT|YTO)[A-Z0-9]{8,16}$/i.test(n) },
  { id: "zt", nameKey: "zt", confidence: "high", test: (n) => /^(ZT|ZTO)[A-Z0-9]{8,16}$/i.test(n) },
  { id: "sto", nameKey: "sto", confidence: "high", test: (n) => /^STO[A-Z0-9]{8,16}$/i.test(n) },
  { id: "yd", nameKey: "yd", confidence: "high", test: (n) => /^(YD|YUNDA)[A-Z0-9]{8,16}$/i.test(n) },
  { id: "jt", nameKey: "jt", confidence: "high", test: (n) => /^(JT|JTEX)[A-Z0-9]{8,18}$/i.test(n) },
  { id: "deppon", nameKey: "deppon", confidence: "high", test: (n) => /^(DPK|DEPPON)[A-Z0-9]{8,16}$/i.test(n) },
  { id: "best", nameKey: "best", confidence: "high", test: (n) => /^(BT|BEST)[A-Z0-9]{8,16}$/i.test(n) },
  { id: "cainiao", nameKey: "cainiao", confidence: "high", test: (n) => /^(CN|LP)\d{10,20}$/i.test(n) },
  { id: "ems", nameKey: "ems", confidence: "high", test: (n) => /^[A-Z]{2}\d{9}[A-Z]{2}$/i.test(n), noteKey: "emsNote" },
  {
    id: "sf",
    nameKey: "sf",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{12}$/.test(n) && /^(1[0235689]|2[02356789]|3[0-9]|5[5-9])\d{10}$/.test(n),
  },
  {
    id: "yd",
    nameKey: "yd",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{13}$/.test(n) && /^1\d{12}$/.test(n),
  },
  {
    id: "zt",
    nameKey: "zt",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{12}$/.test(n) && /^(7[3-8]|8[0-368])\d{10}$/.test(n),
  },
  {
    id: "sto",
    nameKey: "sto",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{12}$/.test(n) && /^(3[3679]|5[0-9]|77)\d{10}$/.test(n),
  },
  {
    id: "yt",
    nameKey: "yt",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{10,12}$/.test(n) && /^[89]\d{9,11}$/.test(n),
  },
  {
    id: "jt",
    nameKey: "jt",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{13,15}$/.test(n) && /^[567]\d{12,14}$/.test(n),
  },
  {
    id: "ems",
    nameKey: "ems",
    confidence: "medium",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{13}$/.test(n) && /^[19]\d{12}$/.test(n),
  },
  {
    id: "jd",
    nameKey: "jd",
    confidence: "low",
    noteKey: "numericAmbiguous",
    test: (n) => /^\d{13,15}$/.test(n) && /^1[1-9]\d{11,13}$/.test(n),
  },
];

/** 去空白、连字符并转大写。 */
export function normalizeExpressId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]/g, "");
}

/** 识别可能的承运商：单号 8–32 位字母数字，按可信度高→中→低排序；空串抛 "empty"，格式不符抛 "invalid"。 */
export function identifyExpress(raw: string): ExpressIdResult {
  const number = normalizeExpressId(raw);
  if (!number) throw new Error("empty");
  if (!/^[A-Z0-9]{8,32}$/.test(number)) throw new Error("invalid");

  const seen = new Set<string>();
  const matches: CarrierMatch[] = [];
  for (const rule of RULES) {
    if (!rule.test(number) || seen.has(rule.id)) continue;
    seen.add(rule.id);
    matches.push({
      id: rule.id,
      nameKey: rule.nameKey,
      confidence: rule.confidence,
      noteKey: rule.noteKey,
    });
  }

  const rank = { high: 0, medium: 1, low: 2 } as const;
  matches.sort((a, b) => rank[a.confidence] - rank[b.confidence]);
  return { number, matches };
}
