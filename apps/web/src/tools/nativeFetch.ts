/**
 * 桌面端原生 HTTP 通道。
 *
 * 在 Tauri 桌面应用中，请求经 `@tauri-apps/plugin-http` 交给 Rust 侧的 reqwest 发出，
 * 不受浏览器同源策略（CORS）与混合内容限制，因此「任意网址探测 / 响应头检测 / URL 状态」
 * 这类工具在桌面端可以拿到真实状态码、响应头与响应体；普通浏览器中则照常回退到
 * `window.fetch`，行为与未接入前完全一致。
 */
import type { fetch as tauriFetch } from "@tauri-apps/plugin-http";

export type AppFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** 是否运行在 Tauri 桌面端（Tauri v2 始终注入 `__TAURI_INTERNALS__`）。 */
export function isDesktopApp(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function loadNativeFetch(): Promise<typeof tauriFetch> {
  return import("@tauri-apps/plugin-http").then((mod) => mod.fetch);
}

export interface AppFetchDeps {
  /** 是否桌面端；默认读取 `window.__TAURI_INTERNALS__` */
  desktop?: () => boolean;
  /** 原生 fetch 加载器；默认懒加载 `@tauri-apps/plugin-http` */
  loadNative?: () => Promise<typeof tauriFetch>;
  /** Web 端回退实现；默认 `window.fetch` */
  fallback?: (input: string | URL, init?: RequestInit) => Promise<Response>;
}

/** 创建 fetch 实现；依赖可注入，便于单元测试。 */
export function createAppFetch(deps: AppFetchDeps = {}): AppFetch {
  const desktop = deps.desktop ?? isDesktopApp;
  const loadNative = deps.loadNative ?? loadNativeFetch;
  const fallback = deps.fallback ?? ((input: string | URL, init?: RequestInit) => fetch(input, init));
  let nativePromise: Promise<typeof tauriFetch> | null = null;

  const getNative = (): Promise<typeof tauriFetch> => {
    if (!nativePromise) {
      nativePromise = loadNative().catch((err: unknown) => {
        // 加载失败时清空缓存，允许之后重试
        nativePromise = null;
        throw err;
      });
    }
    return nativePromise;
  };

  return async (input: string | URL, init?: RequestInit): Promise<Response> => {
    if (!desktop()) return fallback(input, init);
    const native = await getNative();
    // 插件实现会就地删除 init 上的扩展字段（maxRedirections 等），传浅拷贝避免影响调用方
    return native(input, init ? { ...init } : undefined);
  };
}

/** 应用统一使用的 fetch：桌面端走原生通道，Web 端走浏览器 fetch。 */
export const appFetch: AppFetch = createAppFetch();
