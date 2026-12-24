/**
 * 生活垃圾分类查询（本地数据）：按上海等城市通行的四分类（可回收物、有害垃圾、厨余垃圾 / 湿垃圾、其他垃圾 / 干垃圾）整理常见物品。
 * 各地标准略有差异（如干湿垃圾叫法），请以所在城市规定为准。
 */

export type GarbageCategory = "recyclable" | "hazardous" | "kitchen" | "other";

export interface GarbageItem {
  name: string;
  category: GarbageCategory;
  /** 投放提示，可为空字符串 */
  tip: string;
}

export const GARBAGE_CATEGORIES: GarbageCategory[] = ["recyclable", "hazardous", "kitchen", "other"];

type Row = [name: string, category: GarbageCategory, tip?: string];

const ROWS: Row[] = [
  // 可回收物
  ["报纸", "recyclable"],
  ["纸箱", "recyclable", "压扁后投放，保持干燥"],
  ["快递纸箱", "recyclable", "撕掉胶带并压扁"],
  ["书本", "recyclable"],
  ["杂志", "recyclable"],
  ["广告传单", "recyclable"],
  ["信封", "recyclable"],
  ["纸质笔记本", "recyclable", "撕掉塑料封面与金属线圈"],
  ["纸袋", "recyclable"],
  ["牛奶盒（利乐包）", "recyclable", "洗净、压扁后投放"],
  ["塑料瓶", "recyclable", "倒空并压扁"],
  ["洗发水瓶", "recyclable", "用完倒空即可"],
  ["洗衣液瓶", "recyclable"],
  ["食用油桶", "recyclable", "倒净残油"],
  ["塑料玩具", "recyclable", "去除电池后投放"],
  ["塑料衣架", "recyclable"],
  ["塑料桶", "recyclable"],
  ["泡沫塑料", "recyclable"],
  ["玻璃瓶", "recyclable"],
  ["玻璃罐", "recyclable"],
  ["玻璃杯", "recyclable", "完整投放，避免割伤清运人员"],
  ["易拉罐", "recyclable"],
  ["金属罐", "recyclable"],
  ["铁锅", "recyclable"],
  ["旧钥匙", "recyclable"],
  ["旧剪刀", "recyclable", "包好刀刃后投放"],
  ["旧衣服", "recyclable", "干净、干燥"],
  ["床单被套", "recyclable"],
  ["毛绒玩具", "recyclable"],
  ["旧鞋子", "recyclable", "成对、干净"],
  ["旧手机", "recyclable", "清除个人数据后交由回收点"],
  ["旧充电器", "recyclable"],
  ["旧数据线", "recyclable"],
  ["小家电（电饭锅、电风扇等）", "recyclable", "大件家电请预约回收"],
  // 有害垃圾
  ["充电电池（镍氢、锂电池）", "hazardous", "含重金属或电解液，勿丢入其他垃圾"],
  ["纽扣电池", "hazardous"],
  ["铅蓄电池", "hazardous"],
  ["充电宝", "hazardous", "含锂电池，破损易起火，请单独投放"],
  ["废荧光灯管", "hazardous", "含汞，轻拿轻放"],
  ["节能灯", "hazardous"],
  ["过期药品", "hazardous", "连同包装一起投放"],
  ["过期化妆品", "hazardous"],
  ["指甲油", "hazardous"],
  ["油漆桶", "hazardous"],
  ["杀虫剂罐", "hazardous"],
  ["消毒剂", "hazardous"],
  ["水银温度计", "hazardous", "破损后请密封后投放"],
  ["水银血压计", "hazardous"],
  ["打印机墨盒", "hazardous"],
  ["硒鼓", "hazardous"],
  ["废农药瓶", "hazardous"],
  ["染发剂", "hazardous"],
  // 厨余垃圾（湿垃圾）
  ["剩饭剩菜", "kitchen", "沥干水分后投放"],
  ["米饭", "kitchen"],
  ["面条", "kitchen"],
  ["馒头", "kitchen"],
  ["面包", "kitchen"],
  ["苹果核", "kitchen"],
  ["香蕉皮", "kitchen"],
  ["橘子皮", "kitchen"],
  ["西瓜皮", "kitchen"],
  ["葡萄", "kitchen"],
  ["草莓", "kitchen"],
  ["菜叶", "kitchen"],
  ["白菜帮", "kitchen"],
  ["萝卜", "kitchen"],
  ["土豆皮", "kitchen"],
  ["胡萝卜", "kitchen"],
  ["鸡蛋壳", "kitchen"],
  ["小鱼骨", "kitchen", "大块猪牛骨属于其他垃圾"],
  ["虾壳", "kitchen"],
  ["小骨头（鸡骨、鱼骨）", "kitchen"],
  ["茶叶渣", "kitchen"],
  ["咖啡渣", "kitchen"],
  ["瓜子壳", "kitchen"],
  ["花生壳", "kitchen"],
  ["过期食物", "kitchen", "去除包装后投放"],
  ["花卉绿植", "kitchen"],
  ["中药药渣", "kitchen"],
  ["水果果皮", "kitchen"],
  // 其他垃圾（干垃圾）
  ["用过的纸巾", "other", "纸巾遇水降解，不可回收"],
  ["湿巾", "other"],
  ["卫生纸", "other"],
  ["纸尿裤", "other"],
  ["一次性筷子", "other"],
  ["一次性餐盒（有油污）", "other", "洗净的塑料餐盒可作可回收物"],
  ["塑料袋（有油污）", "other", "干净干燥的塑料袋可回收"],
  ["保鲜膜", "other"],
  ["胶带", "other"],
  ["陶瓷碗", "other"],
  ["陶瓷杯", "other"],
  ["破碎陶瓷", "other", "包好后投放，避免割伤"],
  ["烟头", "other", "确认熄灭后投放"],
  ["灰土", "other"],
  ["猫砂", "other"],
  ["宠物粪便", "other"],
  ["干燥剂", "other"],
  ["创可贴", "other"],
  ["一次性口罩", "other"],
  ["普通干电池（碱性、碳性）", "other", "低汞干电池按其他垃圾投放；充电电池与纽扣电池属于有害垃圾"],
  ["猪牛大骨头", "other", "质地坚硬，难以在厨余处理设施中降解"],
  ["核桃壳", "other"],
  ["榴莲壳", "other"],
  ["椰子壳", "other"],
  ["贝壳", "other"],
  ["圆珠笔", "other"],
  ["记号笔", "other"],
  ["牙刷", "other"],
  ["牙膏皮", "other", "铝塑复合材质，不可回收"],
  ["化妆棉", "other"],
  ["吸油纸", "other"],
  ["旧拖把", "other"],
  ["橡皮", "other"],
  ["牙线", "other"],
  ["棉签", "other"],
  ["一次性手套", "other"],
  ["白炽灯泡", "other", "节能灯与荧光灯管属于有害垃圾"],
  ["镜子", "other", "镜面镀层影响玻璃回收"],
  ["雨伞", "other"],
];

export const GARBAGE_ITEMS: GarbageItem[] = ROWS.map(([name, category, tip]) => ({ name, category, tip: tip ?? "" }));

/** 按物品名称搜索，并可限定分类；空查询返回全部。 */
export function searchGarbage(query: string, category: GarbageCategory | "all" = "all"): GarbageItem[] {
  const q = query.trim().toLowerCase();
  return GARBAGE_ITEMS.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q);
  });
}

/** 随机抽一个物品（用于分类小测）；rand 需返回 [0, 1)。 */
export function randomGarbage(rand: () => number = Math.random): GarbageItem {
  const index = Math.min(GARBAGE_ITEMS.length - 1, Math.max(0, Math.floor(rand() * GARBAGE_ITEMS.length)));
  return GARBAGE_ITEMS[index]!;
}
