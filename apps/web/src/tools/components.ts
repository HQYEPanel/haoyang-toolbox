import { defineAsyncComponent, type Component } from "vue";

/** 工具 id → 交互组件（按需加载，每个工具独立分包） */
export const TOOL_COMPONENTS: Record<string, Component> = {
  "text-dedupe": defineAsyncComponent(() => import("./TextDedupeTool.vue")),
  "text-count": defineAsyncComponent(() => import("./TextCountTool.vue")),
  "text-replace": defineAsyncComponent(() => import("./TextReplaceTool.vue")),
  "text-compare": defineAsyncComponent(() => import("./TextCompareTool.vue")),
  "regex-tester": defineAsyncComponent(() => import("./RegexTesterTool.vue")),
  zhconvert: defineAsyncComponent(() => import("./ZhConvertTool.vue")),
  pinyin: defineAsyncComponent(() => import("./PinyinTool.vue")),
  rmb: defineAsyncComponent(() => import("./RmbTool.vue")),
  width: defineAsyncComponent(() => import("./WidthTool.vue")),
  "image-base64": defineAsyncComponent(() => import("./ImageBase64Tool.vue")),
  "image-compress": defineAsyncComponent(() => import("./ImageCompressTool.vue")),
  "image-convert": defineAsyncComponent(() => import("./ImageConvertTool.vue")),
  "json-format": defineAsyncComponent(() => import("./JsonFormatTool.vue")),
  codec: defineAsyncComponent(() => import("./CodecTool.vue")),
  timestamp: defineAsyncComponent(() => import("./TimestampTool.vue")),
  hash: defineAsyncComponent(() => import("./HashTool.vue")),
  password: defineAsyncComponent(() => import("./PasswordTool.vue")),
  uuid: defineAsyncComponent(() => import("./UuidTool.vue")),
  "lunar-convert": defineAsyncComponent(() => import("./LunarConvertTool.vue")),
};
