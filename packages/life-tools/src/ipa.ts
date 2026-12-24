/** 英语国际音标表（DJ 音标，纯数据）：20 个元音与 28 个辅音，每项带例词与中文释义，可在浏览器里朗读例词。 */

export type IpaKind =
  | "monophthong"
  | "diphthong"
  | "plosive"
  | "fricative"
  | "affricate"
  | "nasal"
  | "lateral"
  | "approximant";

export interface IpaItem {
  /** 音标（不含两侧斜杠） */
  symbol: string;
  kind: IpaKind;
  example: string;
  meaning: string;
}

export const IPA_KIND_ORDER: IpaKind[] = [
  "monophthong",
  "diphthong",
  "plosive",
  "fricative",
  "affricate",
  "nasal",
  "lateral",
  "approximant",
];

export const IPA_ITEMS: IpaItem[] = [
  // 单元音（12）
  { symbol: "iː", kind: "monophthong", example: "see", meaning: "看见" },
  { symbol: "ɪ", kind: "monophthong", example: "sit", meaning: "坐" },
  { symbol: "e", kind: "monophthong", example: "bed", meaning: "床" },
  { symbol: "æ", kind: "monophthong", example: "cat", meaning: "猫" },
  { symbol: "ɑː", kind: "monophthong", example: "car", meaning: "汽车" },
  { symbol: "ɒ", kind: "monophthong", example: "hot", meaning: "热的" },
  { symbol: "ɔː", kind: "monophthong", example: "door", meaning: "门" },
  { symbol: "ʊ", kind: "monophthong", example: "book", meaning: "书" },
  { symbol: "uː", kind: "monophthong", example: "food", meaning: "食物" },
  { symbol: "ʌ", kind: "monophthong", example: "cup", meaning: "杯子" },
  { symbol: "ɜː", kind: "monophthong", example: "bird", meaning: "鸟" },
  { symbol: "ə", kind: "monophthong", example: "about", meaning: "关于" },
  // 双元音（8）
  { symbol: "eɪ", kind: "diphthong", example: "day", meaning: "天" },
  { symbol: "aɪ", kind: "diphthong", example: "my", meaning: "我的" },
  { symbol: "ɔɪ", kind: "diphthong", example: "boy", meaning: "男孩" },
  { symbol: "əʊ", kind: "diphthong", example: "go", meaning: "去" },
  { symbol: "aʊ", kind: "diphthong", example: "now", meaning: "现在" },
  { symbol: "ɪə", kind: "diphthong", example: "ear", meaning: "耳朵" },
  { symbol: "eə", kind: "diphthong", example: "hair", meaning: "头发" },
  { symbol: "ʊə", kind: "diphthong", example: "tour", meaning: "旅行" },
  // 爆破音（6）
  { symbol: "p", kind: "plosive", example: "pen", meaning: "钢笔" },
  { symbol: "b", kind: "plosive", example: "bag", meaning: "包" },
  { symbol: "t", kind: "plosive", example: "tea", meaning: "茶" },
  { symbol: "d", kind: "plosive", example: "dog", meaning: "狗" },
  { symbol: "k", kind: "plosive", example: "key", meaning: "钥匙" },
  { symbol: "g", kind: "plosive", example: "girl", meaning: "女孩" },
  // 摩擦音（9）
  { symbol: "f", kind: "fricative", example: "fish", meaning: "鱼" },
  { symbol: "v", kind: "fricative", example: "van", meaning: "面包车" },
  { symbol: "θ", kind: "fricative", example: "think", meaning: "思考" },
  { symbol: "ð", kind: "fricative", example: "this", meaning: "这个" },
  { symbol: "s", kind: "fricative", example: "sun", meaning: "太阳" },
  { symbol: "z", kind: "fricative", example: "zoo", meaning: "动物园" },
  { symbol: "ʃ", kind: "fricative", example: "she", meaning: "她" },
  { symbol: "ʒ", kind: "fricative", example: "measure", meaning: "测量" },
  { symbol: "h", kind: "fricative", example: "hat", meaning: "帽子" },
  // 破擦音（6）
  { symbol: "tʃ", kind: "affricate", example: "chair", meaning: "椅子" },
  { symbol: "dʒ", kind: "affricate", example: "job", meaning: "工作" },
  { symbol: "tr", kind: "affricate", example: "tree", meaning: "树" },
  { symbol: "dr", kind: "affricate", example: "dress", meaning: "连衣裙" },
  { symbol: "ts", kind: "affricate", example: "cats", meaning: "猫（复数）" },
  { symbol: "dz", kind: "affricate", example: "beds", meaning: "床（复数）" },
  // 鼻音（3）
  { symbol: "m", kind: "nasal", example: "man", meaning: "男人" },
  { symbol: "n", kind: "nasal", example: "no", meaning: "不" },
  { symbol: "ŋ", kind: "nasal", example: "sing", meaning: "唱歌" },
  // 边音（1）
  { symbol: "l", kind: "lateral", example: "leg", meaning: "腿" },
  // 近音 / 半元音（3）
  { symbol: "w", kind: "approximant", example: "we", meaning: "我们" },
  { symbol: "j", kind: "approximant", example: "yes", meaning: "是" },
  { symbol: "r", kind: "approximant", example: "red", meaning: "红色" },
];

export interface IpaGroup {
  kind: IpaKind;
  items: IpaItem[];
}

/** 按类别分组（按 IPA_KIND_ORDER 顺序），空组不返回。 */
export function ipaGroups(category: "all" | "vowel" | "consonant" = "all"): IpaGroup[] {
  const vowelKinds: IpaKind[] = ["monophthong", "diphthong"];
  const groups: IpaGroup[] = [];
  for (const kind of IPA_KIND_ORDER) {
    const isVowel = vowelKinds.includes(kind);
    if (category === "vowel" && !isVowel) continue;
    if (category === "consonant" && isVowel) continue;
    const items = IPA_ITEMS.filter((item) => item.kind === kind);
    if (items.length > 0) groups.push({ kind, items });
  }
  return groups;
}

export function ipaCount(category: "all" | "vowel" | "consonant" = "all"): number {
  return ipaGroups(category).reduce((sum, group) => sum + group.items.length, 0);
}
