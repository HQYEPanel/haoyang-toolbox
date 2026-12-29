/**
 * 桌面端（Tauri）事件桥接：仅在桌面环境动态加载 @tauri-apps/api，Web 构建不依赖桌面运行环境。
 * Rust 侧托盘菜单/全局快捷键发出的事件：
 * - "focus-search"：显示窗口后让前端聚焦搜索框
 * - "clipboard-text"：从剪贴板读取的文本（可为空串表示读取失败）
 */
import { isDesktopApp } from "./tools/nativeFetch";

export interface DesktopBridgeHandlers {
  onFocusSearch?: () => void;
  onClipboardText?: (text: string) => void;
}

export async function setupDesktopBridge(handlers: DesktopBridgeHandlers): Promise<boolean> {
  if (!isDesktopApp()) return false;
  try {
    const { listen } = await import("@tauri-apps/api/event");
    await listen("focus-search", () => {
      handlers.onFocusSearch?.();
    });
    await listen<string>("clipboard-text", (event) => {
      const payload = event.payload;
      handlers.onClipboardText?.(typeof payload === "string" ? payload : "");
    });
    return true;
  } catch (error) {
    console.warn("[haoyang-toolbox] desktop bridge unavailable:", error);
    return false;
  }
}
