/**
 * 门户体验：剪贴板内容识别与工具推荐、剪贴板面板状态、搜索框聚焦辅助。
 * 纯本地逻辑，不读取系统剪贴板（桌面端读取由 Tauri 托盘菜单触发并发送事件）。
 */
import { reactive } from "vue";

/** 首页“推荐工具”区展示的工具（均为本地处理工具，新增工具时需确认 id 仍存在） */
export const RECOMMENDED_TOOL_IDS = [
  "json-format",
  "text-dedupe",
  "codec",
  "timestamp",
  "calc",
  "line-tools",
  "text-compare",
  "decode",
] as const;

export type ClipboardKind = "empty" | "json" | "url" | "base64" | "timestamp" | "text";

export function detectClipboardKind(text: string): ClipboardKind {
  const trimmed = text.trim();
  if (!trimmed) return "empty";
  if (/^https?:\/\/\S+$/i.test(trimmed)) return "url";
  if (/^\d{10}$/.test(trimmed) || /^\d{13}$/.test(trimmed)) return "timestamp";
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // 不是合法 JSON，继续按普通文本判断
    }
  }
  if (
    trimmed.length >= 8 &&
    trimmed.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) &&
    (trimmed.endsWith("=") || (/[A-Z]/.test(trimmed) && /[0-9]/.test(trimmed)))
  ) {
    return "base64";
  }
  return "text";
}

/** 按剪贴板内容类型推荐可用的工具 id（顺序即展示顺序） */
export function recommendClipboardTools(text: string): string[] {
  switch (detectClipboardKind(text)) {
    case "json":
      return ["json-format", "jsondiff", "json-query"];
    case "url":
      return ["codec", "text-dedupe"];
    case "base64":
      return ["decode", "codec"];
    case "timestamp":
      return ["timestamp"];
    case "text":
      return ["text-dedupe", "line-tools", "text-compare", "calc"];
    default:
      return [];
  }
}

export function previewClipboardText(text: string, maxLength = 240): string {
  const trimmed = text.trim();
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength)}…` : trimmed;
}

export interface PortalState {
  /** null 表示未打开剪贴板面板；"" 表示剪贴板为空或读取失败 */
  clipboardText: string | null;
}

export const portalStore = reactive<PortalState>({ clipboardText: null });

export function setClipboardText(text: string): void {
  portalStore.clipboardText = text;
}

export function dismissClipboard(): void {
  portalStore.clipboardText = null;
}

/** 聚焦首页搜索框（Web 与桌面端共用，桌面端由托盘快捷键事件触发） */
export function focusSearchInput(): void {
  if (typeof document === "undefined") return;
  const input = document.querySelector<HTMLInputElement>(".hy-search input");
  if (!input) return;
  input.focus();
  input.select();
}
