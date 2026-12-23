/** 常用公共服务热线（本地静态整理，可按分类与关键词搜索）。 */

import raw from "./hotline-data.json";

export type HotlineCat = "gov" | "telecom" | "bank" | "utility";

export type HotlineItem = {
  id: string;
  cat: HotlineCat;
  name: string;
  nameTw: string;
  nameEn: string;
  number: string;
};

type HotlineFile = {
  updatedAt: string;
  note: string;
  items: HotlineItem[];
};

const data = raw as HotlineFile;

export const HOTLINE_UPDATED_AT = data.updatedAt;
export const HOTLINE_ITEMS: HotlineItem[] = data.items;

/** 按界面语言取名称：zh-TW 用繁体名，en-US / en 用英文名，其余简体。 */
export function hotlineDisplayName(item: HotlineItem, locale: string): string {
  if (locale === "zh-TW") return item.nameTw || item.name;
  if (locale === "en-US" || locale === "en") return item.nameEn || item.name;
  return item.name;
}

export function searchHotlines(query: string, cat?: HotlineCat | "all"): HotlineItem[] {
  const q = query.trim().toLowerCase();
  return HOTLINE_ITEMS.filter((item) => {
    if (cat && cat !== "all" && item.cat !== cat) return false;
    if (!q) return true;
    const hay = [item.name, item.nameTw, item.nameEn, item.number, item.id].join(" ").toLowerCase();
    return hay.includes(q);
  });
}
