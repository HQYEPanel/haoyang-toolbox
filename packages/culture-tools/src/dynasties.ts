/** 中国历史朝代顺序表（本地数据）：主要朝代与并立政权的起止年份、都城、今地与开国君主。 */

export interface Dynasty {
  id: string;
  name: string;
  /** 起始年份；负数表示公元前 */
  start: number;
  /** 结束年份；null 表示至今 */
  end: number | null;
  /** 夏商周等上古年代为约数 */
  approx: boolean;
  capital: string;
  /** 都城今地 */
  present: string;
  founder: string;
}

type Row = [id: string, name: string, start: number, end: number | null, approx: boolean, capital: string, present: string, founder: string];

const ROWS: Row[] = [
  ["xia", "夏", -2070, -1600, true, "阳城、斟鄩", "河南登封、偃师", "禹"],
  ["shang", "商", -1600, -1046, true, "亳、殷", "河南商丘、安阳", "汤"],
  ["zhou-west", "西周", -1046, -771, false, "镐京", "陕西西安", "周武王姬发"],
  ["spring-autumn", "春秋", -770, -476, false, "洛邑", "河南洛阳", "周平王姬宜臼"],
  ["warring", "战国", -475, -221, false, "洛邑（周王室）", "河南洛阳", "诸侯并立"],
  ["qin", "秦", -221, -207, false, "咸阳", "陕西咸阳", "秦始皇嬴政"],
  ["han-west", "西汉", -202, 8, false, "长安", "陕西西安", "汉高祖刘邦"],
  ["xin", "新", 9, 23, false, "常安（长安）", "陕西西安", "王莽"],
  ["han-east", "东汉", 25, 220, false, "洛阳", "河南洛阳", "汉光武帝刘秀"],
  ["three-kingdoms", "三国", 220, 280, false, "洛阳、成都、建业", "河南洛阳、四川成都、江苏南京", "曹丕、刘备、孙权"],
  ["jin-west", "西晋", 266, 316, false, "洛阳", "河南洛阳", "晋武帝司马炎"],
  ["jin-east", "东晋", 317, 420, false, "建康", "江苏南京", "晋元帝司马睿"],
  ["north-south", "南北朝", 420, 589, false, "平城、洛阳、建康", "山西大同、河南洛阳、江苏南京", "刘裕等"],
  ["sui", "隋", 581, 618, false, "大兴（长安）", "陕西西安", "隋文帝杨坚"],
  ["tang", "唐", 618, 907, false, "长安", "陕西西安", "唐高祖李渊"],
  ["five-dynasties", "五代十国", 907, 979, false, "开封、洛阳等", "河南开封、洛阳等", "朱温等"],
  ["liao", "辽", 916, 1125, false, "上京临潢府", "内蒙古巴林左旗", "辽太祖耶律阿保机"],
  ["song-north", "北宋", 960, 1127, false, "东京（开封）", "河南开封", "宋太祖赵匡胤"],
  ["xixia", "西夏", 1038, 1227, false, "兴庆府", "宁夏银川", "夏景宗李元昊"],
  ["jin", "金", 1115, 1234, false, "会宁府、中都、汴京", "黑龙江哈尔滨、北京、河南开封", "金太祖完颜阿骨打"],
  ["song-south", "南宋", 1127, 1279, false, "临安", "浙江杭州", "宋高宗赵构"],
  ["yuan", "元", 1271, 1368, false, "大都", "北京", "元世祖忽必烈"],
  ["ming", "明", 1368, 1644, false, "应天（南京）、北京", "江苏南京、北京", "明太祖朱元璋"],
  ["qing", "清", 1636, 1912, false, "盛京、北京", "辽宁沈阳、北京", "清太宗皇太极"],
  ["roc", "中华民国", 1912, 1949, false, "南京", "江苏南京", "孙中山"],
  ["prc", "中华人民共和国", 1949, null, false, "北京", "北京", "—"],
];

export const DYNASTIES: Dynasty[] = ROWS.map(([id, name, start, end, approx, capital, present, founder]) => ({
  id,
  name,
  start,
  end,
  approx,
  capital,
  present,
  founder,
}));

/** 年份显示：负数加「前」，null 不会传入。 */
export function formatYear(year: number): string {
  return year < 0 ? `前${-year}` : String(year);
}

/** 朝代起止文本，如「约前2070 — 前1600」「1636 — 1912」「1949 — 至今」。 */
export function formatDynastyPeriod(dynasty: Pick<Dynasty, "start" | "end" | "approx">): string {
  const start = `${dynasty.approx ? "约" : ""}${formatYear(dynasty.start)}`;
  const end = dynasty.end === null ? "至今" : formatYear(dynasty.end);
  return `${start} — ${end}`;
}

/** 按朝代名、都城、今地或开国君主搜索。 */
export function searchDynasties(query: string): Dynasty[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...DYNASTIES];
  return DYNASTIES.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.capital.toLowerCase().includes(q) ||
      item.present.toLowerCase().includes(q) ||
      item.founder.toLowerCase().includes(q),
  );
}
