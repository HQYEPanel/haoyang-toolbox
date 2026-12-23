/** 三包 / 七日无理由时效估算 — 静态规则表 + 日期推算；非法律意见。 */

export type SanbaoCatId =
  | "online7"
  | "return7"
  | "replace15"
  | "repair1y"
  | "repair3y"
  | "phone_bundle";

export type SanbaoItem = {
  id: SanbaoCatId;
  /** 从锚定日（购买 / 签收）起顺延的日历天数 */
  days: number;
  /** 为 true 时返回多行组合（手机 7 退 / 15 换 / 1 年修） */
  bundle?: boolean;
};

export const SANBAO_ITEMS: SanbaoItem[] = [
  { id: "online7", days: 7 },
  { id: "return7", days: 7 },
  { id: "replace15", days: 15 },
  { id: "repair1y", days: 365 },
  { id: "repair3y", days: 365 * 3 },
  { id: "phone_bundle", days: 7, bundle: true },
];

/** 手机条目示意组合：7 天包退 / 15 天包换 / 1 年包修。 */
export const PHONE_BUNDLE = [
  { id: "return7", days: 7 },
  { id: "replace15", days: 15 },
  { id: "repair1y", days: 365 },
] as const;

export type SanbaoDeadline = {
  catId: SanbaoCatId;
  anchor: string;
  days: number;
  deadline: string;
};

function parseYmd(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
  if (!m) throw new Error("invalid");
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d, 12, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) throw new Error("invalid");
  return dt;
}

function fmt(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getSanbao(id: SanbaoCatId): SanbaoItem {
  const row = SANBAO_ITEMS.find((x) => x.id === id);
  if (!row) throw new Error("invalid");
  return row;
}

/** 截止日 = 锚定日 + 规则天数（自然日）。条目为组合时抛错。 */
export function calcSanbaoDeadline(catId: SanbaoCatId, anchorYmd: string): SanbaoDeadline {
  const item = getSanbao(catId);
  if (item.bundle) throw new Error("bundle");
  const start = parseYmd(anchorYmd);
  const end = new Date(start);
  end.setDate(end.getDate() + item.days);
  return { catId, anchor: fmt(start), days: item.days, deadline: fmt(end) };
}

/** 手机常见组合（7 退 / 15 换 / 1 年修）的截止日列表。 */
export function calcPhoneBundle(anchorYmd: string): SanbaoDeadline[] {
  return PHONE_BUNDLE.map((row) => {
    const start = parseYmd(anchorYmd);
    const end = new Date(start);
    end.setDate(end.getDate() + row.days);
    return { catId: row.id as SanbaoCatId, anchor: fmt(start), days: row.days, deadline: fmt(end) };
  });
}
