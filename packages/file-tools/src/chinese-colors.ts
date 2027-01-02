/**
 * 中国传统色数据（161 色，9 个色系）。
 * 数据来源：chinese-colors（https://github.com/zerosoul/chinese-colors，MIT License，Copyright (c) 2019 Tristan Yang）。
 * 仅保留名称、HEX、色系与简介，全部内置于本地，不发起网络请求。
 */

export interface ChineseColor {
  /** 传统色名称，如「胭脂」「天青」 */
  name: string;
  /** #rrggbb 小写 HEX */
  hex: string;
  /** 所属色系：红 / 黄 / 绿 / 蓝 / 苍 / 水 / 灰白 / 黑 / 金银 */
  family: string;
  /** 简短释义（来自传统色资料） */
  intro: string;
}

export interface ChineseColorFamily {
  name: string;
  /** 该色系的代表色 */
  hex: string;
  count: number;
}

export const CHINESE_COLOR_FAMILIES: string[] = [
  "红",
  "黄",
  "绿",
  "蓝",
  "苍",
  "水",
  "灰白",
  "黑",
  "金银",
];

export const CHINESE_COLORS: ChineseColor[] = [
  { name: "粉红", hex: "#ffb3a7", family: "红", intro: "即浅红色。别称：妃色、杨妃色、湘妃色、妃红色" },
  { name: "妃色", hex: "#ed5736", family: "红", intro: "妃红色。古同\"绯\"，粉红色。杨妃色湘妃色粉红皆同义。" },
  { name: "品红", hex: "#f00056", family: "红", intro: "比大红浅的红色（这里的\"品红\"估计是指的\"一品红\"，是基于大红色系的，和现在我们印刷用色的\"品红M100\"不是一个概念）" },
  { name: "桃红", hex: "#f47983", family: "红", intro: "桃花的颜色，比粉红略鲜润的颜色。（不大于M70的色彩，有时可加入适量黄色）" },
  { name: "海棠红", hex: "#db5a6b", family: "红", intro: "淡紫红色、较桃红色深一些，是非常妩媚娇艳的颜色。" },
  { name: "石榴红", hex: "#f20c00", family: "红", intro: "石榴花的颜色，高色度和纯度的红色。" },
  { name: "樱桃色", hex: "#c93756", family: "红", intro: "鲜红色" },
  { name: "银红", hex: "#f05654", family: "红", intro: "银朱和粉红色颜料配成的颜色。多用来形容有光泽的各种红色，尤指有光泽浅红。" },
  { name: "大红", hex: "#ff2121", family: "红", intro: "正红色，三原色中的红，传统的中国红，又称绛色（RGB色中的R255系列明度）" },
  { name: "绛紫", hex: "#8c4356", family: "红", intro: "紫中略带红的颜色" },
  { name: "绯红", hex: "#c83c23", family: "红", intro: "艳丽的深红" },
  { name: "胭脂", hex: "#9d2933", family: "红", intro: "1，女子装扮时用的胭脂的颜色。2，国画暗红色颜料" },
  { name: "朱红", hex: "#ff4c00", family: "红", intro: "朱砂的颜色，比大红活泼，也称铅朱朱色丹色（在YM对等的情况下，适量减少红色的成分就是该色的色彩系列感觉）" },
  { name: "丹", hex: "#ff4e20", family: "红", intro: "丹砂的鲜艳红色" },
  { name: "彤", hex: "#f35336", family: "红", intro: "赤色" },
  { name: "茜色", hex: "#cb3a56", family: "红", intro: "茜草染的色彩，呈深红色" },
  { name: "火红", hex: "#ff2d51", family: "红", intro: "火焰的红色，赤色" },
  { name: "赫赤", hex: "#c91f37", family: "红", intro: "深红，火红。泛指赤色、火红色。" },
  { name: "嫣红", hex: "#ef7a82", family: "红", intro: "鲜艳的红色" },
  { name: "洋红", hex: "#ff0097", family: "红", intro: "色橘红（这个色彩方向不太对，通常洋红指的是倾向于M100系列的红色，应该削弱黄色成分。）" },
  { name: "炎", hex: "#ff3300", family: "红", intro: "引申为红色" },
  { name: "赤", hex: "#c3272b", family: "红", intro: "本义火的颜色，即红色" },
  { name: "绾", hex: "#a98175", family: "红", intro: "绛色；浅绛色" },
  { name: "枣红", hex: "#c32136", family: "红", intro: "即深红（色相不变，是深浅变化）" },
  { name: "檀", hex: "#b36d61", family: "红", intro: "浅红色，浅绛色" },
  { name: "殷红", hex: "#be002f", family: "红", intro: "发黑的红色。" },
  { name: "酡红", hex: "#dc3023", family: "红", intro: "像饮酒后脸上泛现的红色，泛指脸红" },
  { name: "酡颜", hex: "#f9906f", family: "红", intro: "饮酒脸红的样子。亦泛指脸红色" },
  { name: "鹅黄", hex: "#fff143", family: "黄", intro: "淡黄色（鹅嘴的颜色，高明度微偏红黄色）" },
  { name: "鸭黄", hex: "#faff72", family: "黄", intro: "小鸭毛的黄色" },
  { name: "樱草色", hex: "#eaff56", family: "黄", intro: "淡黄色" },
  { name: "杏黄", hex: "#ffa631", family: "黄", intro: "成熟杏子的黄色（Y100M20~30感觉的色彩，比较常用且有浓郁中国味道）" },
  { name: "杏红", hex: "#ff8c31", family: "黄", intro: "成熟杏子偏红色的一种颜色" },
  { name: "橘黄", hex: "#ff8936", family: "黄", intro: "柑橘的黄色。" },
  { name: "橙黄", hex: "#ffa400", family: "黄", intro: "同上。（Y100M50感觉的色彩，现代感比较强。广告上用得较多）" },
  { name: "橘红", hex: "#ff7500", family: "黄", intro: "柑橘皮所呈现的红色。" },
  { name: "姜黄", hex: "#ffc773", family: "黄", intro: "中药名。别名黄姜。为姜科植物姜黄的根茎。又指人脸色不正,呈黄白色" },
  { name: "缃色", hex: "#f0c239", family: "黄", intro: "浅黄色" },
  { name: "橙色", hex: "#fa8c35", family: "黄", intro: "界于红色和黄色之间的混合色" },
  { name: "茶色", hex: "#b35c44", family: "黄", intro: "一种比栗色稍红的棕橙色至浅棕色" },
  { name: "驼色", hex: "#a88462", family: "黄", intro: "一种比咔叽色稍红而微淡、比肉桂色黄而稍淡和比核桃棕色黄而暗的浅黄棕色" },
  { name: "昏黄", hex: "#c89b40", family: "黄", intro: "形容天色、灯光等呈幽暗的黄色" },
  { name: "栗色", hex: "#60281e", family: "黄", intro: "栗壳的颜色。即紫黑色" },
  { name: "棕色", hex: "#b25d25", family: "黄", intro: "棕毛的颜色,即褐色。1，在红色和黄色之间的任何一种颜色2，适中的暗淡和适度的浅黑。" },
  { name: "棕绿", hex: "#827100", family: "黄", intro: "绿中泛棕色的一种颜色" },
  { name: "棕黑", hex: "#7c4b00", family: "黄", intro: "深棕色。" },
  { name: "棕红", hex: "#9b4400", family: "黄", intro: "红褐色。" },
  { name: "棕黄", hex: "#ae7000", family: "黄", intro: "浅褐色。" },
  { name: "赭", hex: "#9c5333", family: "黄", intro: "赤红如赭土的颜料,古人用以饰面" },
  { name: "赭色", hex: "#955539", family: "黄", intro: "红色、赤红色。" },
  { name: "琥珀", hex: "#ca6924", family: "黄", intro: "" },
  { name: "褐色", hex: "#6e511e", family: "黄", intro: "黄黑色" },
  { name: "枯黄", hex: "#d3b17d", family: "黄", intro: "干枯焦黄" },
  { name: "黄栌", hex: "#e29c45", family: "黄", intro: "一种落叶灌木，花黄绿色,叶子秋天变成红色。木材黄色可做染料。" },
  { name: "秋色", hex: "#896c39", family: "黄", intro: "1，中常橄榄棕色,它比一般橄榄棕色稍暗,且稍稍绿些。2，古以秋为金,其色白,故代指白色。" },
  { name: "秋香色", hex: "#d9b611", family: "黄", intro: "浅橄榄色浅黄绿色。（直接在Y中掺入k10~30可得到不同浓淡的该类色彩）" },
  { name: "嫩绿", hex: "#bddd22", family: "绿", intro: "像刚长出的嫩叶的浅绿色" },
  { name: "柳黄", hex: "#c9dd22", family: "绿", intro: "像柳树芽那样的浅黄色" },
  { name: "柳绿", hex: "#afdd22", family: "绿", intro: "柳叶的青绿色" },
  { name: "竹青", hex: "#789262", family: "绿", intro: "竹子的绿色" },
  { name: "葱黄", hex: "#a3d900", family: "绿", intro: "黄绿色，嫩黄色" },
  { name: "葱绿", hex: "#9ed900", family: "绿", intro: "1:浅绿又略显微黄的颜色 2:草木青翠的样子" },
  { name: "葱青", hex: "#0eb83a", family: "绿", intro: "淡淡的青绿色" },
  { name: "葱倩", hex: "#0eb840", family: "绿", intro: "青绿色" },
  { name: "青葱", hex: "#0aa344", family: "绿", intro: "翠绿色,形容植物浓绿" },
  { name: "油绿", hex: "#00bc12", family: "绿", intro: "光润而浓绿的颜色。以上几种绿色都是明亮可爱的色彩。" },
  { name: "绿沈", hex: "#0c8918", family: "绿", intro: "（沉）深绿" },
  { name: "碧色", hex: "#1bd1a5", family: "绿", intro: "1，青绿色。2，青白色,浅蓝色。" },
  { name: "碧绿", hex: "#2add9c", family: "绿", intro: "鲜艳的青绿色" },
  { name: "青碧", hex: "#48c0a3", family: "绿", intro: "鲜艳的青蓝色" },
  { name: "翡翠色", hex: "#3de1ad", family: "绿", intro: "1，翡翠鸟羽毛的青绿色。2，翡翠宝石的颜色。（C-Y≥30的系列色彩，多与白色配合以体现清新明丽感觉，与黑色配合效果不好该色个性柔弱，会被黑色牵制）" },
  { name: "草绿", hex: "#40de5a", family: "绿", intro: "绿而略黄的颜色。" },
  { name: "青色", hex: "#00e09e", family: "绿", intro: "1，一类带绿的蓝色,中等深浅,高度饱和。3，本义是蓝色。4，一般指深绿色。5，也指黑色。6，四色印刷中的一色。2，特指三补色中的一色。" },
  { name: "青翠", hex: "#00e079", family: "绿", intro: "鲜绿" },
  { name: "青白", hex: "#c0ebd7", family: "绿", intro: "白而发青,尤指脸没有血色" },
  { name: "鸭卵青", hex: "#e0eee8", family: "绿", intro: "淡青灰色，极淡的青绿色" },
  { name: "蟹壳青", hex: "#bbcdc5", family: "绿", intro: "深灰绿色" },
  { name: "鸦青", hex: "#424c50", family: "绿", intro: "鸦羽的颜色。即黑而带有紫绿光的颜色。" },
  { name: "绿色", hex: "#00e500", family: "绿", intro: "1，在光谱中介于蓝与黄之间的那种颜色。2，本义青中带黄的颜色。3，引申为黑色，如绿鬓乌黑而光亮的鬓发。代指为青春年少的容颜。（现代色彩研究中，把绿色提高到了一个重要的位置，和其它红黄兰三原色并列研究，称做\"心理原色\"之一）" },
  { name: "豆绿", hex: "#9ed048", family: "绿", intro: "浅黄绿色" },
  { name: "豆青", hex: "#96ce54", family: "绿", intro: "浅青绿色" },
  { name: "石青", hex: "#7bcfa6", family: "绿", intro: "淡灰绿色" },
  { name: "玉色", hex: "#2edfa3", family: "绿", intro: "玉的颜色，高雅的淡绿、淡青色" },
  { name: "缥", hex: "#7fecad", family: "绿", intro: "绿色而微白" },
  { name: "艾绿", hex: "#a4e2c6", family: "绿", intro: "艾草的颜色。偏苍白的绿色" },
  { name: "松柏绿", hex: "#21a675", family: "绿", intro: "经冬松柏叶的深绿" },
  { name: "松花绿", hex: "#057748", family: "绿", intro: "亦作\"松花\"、\"松绿\"。偏黑的深绿色,墨绿。" },
  { name: "松花色", hex: "#bce672", family: "绿", intro: "浅黄绿色。（松树花粉的颜色）《红楼梦》中提及松花配桃红为娇艳" },
  { name: "蓝", hex: "#44cef6", family: "蓝", intro: "三原色的一种。像晴天天空的颜色（这里的蓝色指的不是RGB色彩中的B，而是CMY色彩中的C）" },
  { name: "靛青", hex: "#177cb0", family: "蓝", intro: "也叫\"蓝靛\"。用蓼蓝叶泡水调和与石灰沉淀所得的蓝色染料。呈深蓝绿色（靛，发音dian四声，有些地方将蓝墨水称为\"靛水\"或者\"兰靛水\"）" },
  { name: "靛蓝", hex: "#065279", family: "蓝", intro: "由植物(例如靛蓝或菘蓝属植物)得到的蓝色染料" },
  { name: "碧蓝", hex: "#3eede7", family: "蓝", intro: "青蓝色" },
  { name: "蔚蓝", hex: "#70f3ff", family: "蓝", intro: "类似晴朗天空的颜色的一种蓝色" },
  { name: "宝蓝", hex: "#4b5cc4", family: "蓝", intro: "鲜艳明亮的蓝色（英文中为RoyalBlue即皇家蓝色，是皇室选用的色彩，多和小面积纯黄色（金色）配合使用。）" },
  { name: "蓝灰色", hex: "#a1afc9", family: "蓝", intro: "一种近于灰略带蓝的深灰色" },
  { name: "藏青", hex: "#2e4e7e", family: "蓝", intro: "蓝而近黑" },
  { name: "藏蓝", hex: "#3b2e7e", family: "蓝", intro: "蓝里略透红色" },
  { name: "黛", hex: "#4a4266", family: "蓝", intro: "别名：黛色，黛螺。青黑色的颜料。古代女子用以画眉。绘画或画眉所使用的青黑色颜料，代指女子眉妩。" },
  { name: "黛绿", hex: "#426666", family: "蓝", intro: "墨绿" },
  { name: "黛蓝", hex: "#425066", family: "蓝", intro: "深蓝色" },
  { name: "黛紫", hex: "#574266", family: "蓝", intro: "深紫色" },
  { name: "紫色", hex: "#8d4bbb", family: "蓝", intro: "蓝和红组成的颜色。古人以紫为祥瑞的颜色。代指与帝王、皇宫有关的事物" },
  { name: "紫酱", hex: "#815463", family: "蓝", intro: "浑浊的紫色" },
  { name: "酱紫", hex: "#815476", family: "蓝", intro: "紫中略带红的颜色" },
  { name: "紫檀", hex: "#4c221b", family: "蓝", intro: "檀木的颜色，也称乌檀色乌木色" },
  { name: "绀青绀紫", hex: "#003371", family: "蓝", intro: "纯度较低的深紫色" },
  { name: "紫棠", hex: "#56004f", family: "蓝", intro: "黑红色" },
  { name: "青莲", hex: "#801dae", family: "蓝", intro: "偏蓝的紫色" },
  { name: "群青", hex: "#4c8dae", family: "蓝", intro: "深蓝色" },
  { name: "雪青", hex: "#b0a4e3", family: "蓝", intro: "浅蓝紫色" },
  { name: "丁香色", hex: "#cca4e3", family: "蓝", intro: "紫丁香的颜色，浅浅的紫色，很娇柔淡雅的色彩" },
  { name: "藕色", hex: "#edd1d8", family: "蓝", intro: "浅灰而略带红的颜色" },
  { name: "藕荷色", hex: "#e4c6d0", family: "蓝", intro: "浅紫而略带红的颜色" },
  { name: "苍色", hex: "#75878a", family: "苍", intro: "即各种颜色掺入黑色后的颜色" },
  { name: "苍翠", hex: "#519a73", family: "苍", intro: "" },
  { name: "苍黄", hex: "#a29b7c", family: "苍", intro: "" },
  { name: "苍青", hex: "#7397ab", family: "苍", intro: "" },
  { name: "苍黑", hex: "#395260", family: "苍", intro: "" },
  { name: "苍白", hex: "#d1d9e0", family: "苍", intro: "准确的说是掺入不同灰度级别的灰色" },
  { name: "水色", hex: "#88ada6", family: "水", intro: "" },
  { name: "水红", hex: "#f3d3e7", family: "水", intro: "" },
  { name: "水绿", hex: "#d4f2e7", family: "水", intro: "" },
  { name: "水蓝", hex: "#d2f0f4", family: "水", intro: "" },
  { name: "淡青", hex: "#d3e0f3", family: "水", intro: "" },
  { name: "湖蓝", hex: "#30dff3", family: "水", intro: "" },
  { name: "湖绿", hex: "#25f8cb", family: "水", intro: "皆是浅色。深色淡色，颜色深的或浅的，不再一一列出。" },
  { name: "精白", hex: "#ffffff", family: "灰白", intro: "纯白，洁白，净白，粉白。" },
  { name: "象牙白", hex: "#fffbf0", family: "灰白", intro: "乳白色" },
  { name: "雪白", hex: "#f2fdff", family: "灰白", intro: "如雪般洁白" },
  { name: "月白", hex: "#d6ecf0", family: "灰白", intro: "淡蓝色" },
  { name: "缟", hex: "#f2ecde", family: "灰白", intro: "白色" },
  { name: "素", hex: "#e0f0e9", family: "灰白", intro: "白色，无色" },
  { name: "荼白", hex: "#f3f9f1", family: "灰白", intro: "如荼之白色" },
  { name: "霜色", hex: "#e9f1f6", family: "灰白", intro: "白霜的颜色。" },
  { name: "花白", hex: "#c2ccd0", family: "灰白", intro: "白色和黑色混杂的。斑白的夹杂有灰色的白" },
  { name: "鱼肚白", hex: "#fcefe8", family: "灰白", intro: "似鱼腹部的颜色，多指黎明时东方的天色颜色（M5Y5）" },
  { name: "莹白", hex: "#e3f9fd", family: "灰白", intro: "晶莹洁白" },
  { name: "灰色", hex: "#808080", family: "灰白", intro: "黑色和白色混和成的一种颜色" },
  { name: "牙色", hex: "#eedeb0", family: "灰白", intro: "与象牙相似的淡黄色（暖白）" },
  { name: "铅白", hex: "#f0f0f4", family: "灰白", intro: "铅粉的白色。铅粉，国画颜料，日久易氧化\"返铅\"变黑。铅粉在古时用以搽脸的化妆品。（冷白）" },
  { name: "玄色", hex: "#622a1d", family: "黑", intro: "赤黑色，黑中带红的颜色，又泛指黑色" },
  { name: "玄青", hex: "#3d3b4f", family: "黑", intro: "深黑色" },
  { name: "乌色", hex: "#725e82", family: "黑", intro: "暗而呈黑的颜色" },
  { name: "乌黑", hex: "#392f41", family: "黑", intro: "深黑；漆黑" },
  { name: "漆黑", hex: "#161823", family: "黑", intro: "非常黑的" },
  { name: "墨色", hex: "#50616d", family: "黑", intro: "即黑色" },
  { name: "墨灰", hex: "#758a99", family: "黑", intro: "即黑灰" },
  { name: "黑色", hex: "#000000", family: "黑", intro: "亮度最低的非彩色的或消色差的物体的颜色；最暗的灰色；与白色截然不同的消色差的颜色；被认为特别属于那些既不能反射、又不能透过能使人感觉到的微小入射光的物体,任何亮度很低的物体颜色。" },
  { name: "缁色", hex: "#493131", family: "黑", intro: "帛黑色" },
  { name: "煤黑", hex: "#312520", family: "黑", intro: "别称：象牙黑。都是黑，不过有冷暖之分" },
  { name: "黧", hex: "#5d513c", family: "黑", intro: "黑中带黄的颜色" },
  { name: "黎", hex: "#75664d", family: "黑", intro: "黑中带黄似黎草色" },
  { name: "黝", hex: "#6b6882", family: "黑", intro: "本义为淡黑色或微青黑色。" },
  { name: "黝黑", hex: "#665757", family: "黑", intro: "（皮肤暴露在太阳光下而晒成的）青黑色" },
  { name: "黯", hex: "#41555d", family: "黑", intro: "深黑色、泛指黑色" },
  { name: "赤金", hex: "#f2be45", family: "金银", intro: "足金的颜色" },
  { name: "金色", hex: "#eacd76", family: "金银", intro: "平均为深黄色带光泽的颜色" },
  { name: "银白", hex: "#e9e7ef", family: "金银", intro: "带银光的白色" },
  { name: "老银", hex: "#bacac6", family: "金银", intro: "金属氧化后的色彩" },
  { name: "乌金", hex: "#a78e44", family: "金银", intro: "" },
  { name: "铜绿", hex: "#549688", family: "金银", intro: "" },
];

/** 各色系及其代表色与色数（顺序固定：红、黄、绿、蓝、苍、水、灰白、黑、金银） */
export const CHINESE_COLOR_GROUPS: ChineseColorFamily[] = [
  { name: "红", hex: "#ffb3a7", count: 28 },
  { name: "黄", hex: "#fff143", count: 28 },
  { name: "绿", hex: "#0aa344", count: 32 },
  { name: "蓝", hex: "#44cef6", count: 25 },
  { name: "苍", hex: "#75878a", count: 6 },
  { name: "水", hex: "#d2f0f4", count: 7 },
  { name: "灰白", hex: "#f0f0f4", count: 14 },
  { name: "黑", hex: "#000000", count: 15 },
  { name: "金银", hex: "#eacd76", count: 6 },
];

/**
 * 检索/筛选中国传统色：按名称、HEX（可省略 #）与色系匹配，忽略大小写；
 * query 为空时返回指定色系的全部颜色（family 为空则返回全部 161 色）。
 */
export function searchChineseColors(query: string, family?: string | null): ChineseColor[] {
  const q = query.trim().toLowerCase().replace(/^#/, "");
  return CHINESE_COLORS.filter((color) => {
    if (family && color.family !== family) return false;
    if (!q) return true;
    return (
      color.name.toLowerCase().includes(q) ||
      color.hex.slice(1).includes(q) ||
      color.family.toLowerCase().includes(q)
    );
  });
}

/** 按传统色名称精确查找（不存在返回 null） */
export function findChineseColor(name: string): ChineseColor | null {
  const key = name.trim();
  return CHINESE_COLORS.find((color) => color.name === key) ?? null;
}
