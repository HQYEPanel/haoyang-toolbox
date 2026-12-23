import commonZhCN from "../zh-CN/common.json";
import docsZhCN from "../zh-CN/docs.json";
import toolsZhCN from "../zh-CN/tools.json";
import commonZhTW from "../zh-TW/common.json";
import docsZhTW from "../zh-TW/docs.json";
import toolsZhTW from "../zh-TW/tools.json";
import commonEnUS from "../en-US/common.json";
import docsEnUS from "../en-US/docs.json";
import toolsEnUS from "../en-US/tools.json";

export const LOCALE_CODES = ["zh-CN", "zh-TW", "en-US"] as const;
export type LocaleCode = (typeof LOCALE_CODES)[number];

export const messages = {
  "zh-CN": { common: commonZhCN, tools: toolsZhCN, docs: docsZhCN },
  "zh-TW": { common: commonZhTW, tools: toolsZhTW, docs: docsZhTW },
  "en-US": { common: commonEnUS, tools: toolsEnUS, docs: docsEnUS },
} as const;

/** 语言切换器里显示的各语言自称（不随当前语言翻译） */
export const LOCALE_NATIVE_LABELS: Record<LocaleCode, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  "en-US": "English",
};
