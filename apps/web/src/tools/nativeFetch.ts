/**
 * 桌面端原生 HTTP 通道。
 *
 * 在 Tauri 桌面应用中，请求经 `@tauri-apps/plugin-http` 交给 Rust 侧的 reqwest 发出，
 * 不受浏览器同源策略（CORS）与混合内容限制，因此「任意网址探测 / 响应头检测 / URL 状态」
 * 这类工具在桌面端可以拿到真实状态码、响应头与响应体；普通浏览器中则照常回退到
 * `window.fetch`，行为与未接入前完全一致。
 */
import type { fetch as tauriFetch } from "@tauri-apps/plugin-http";

export interface AppFetchInit extends RequestInit {
  /** 仅桌面端生效：连接超时（毫秒），传给插件的 Rust 客户端；不传时默认 15 秒 */
  connectTimeout?: number;
}

export type AppFetch = (input: string | URL, init?: AppFetchInit) => Promise<Response>;

/** 桌面端默认连接超时：避免目标主机不可达时请求长期挂起（调用方仍可用 AbortSignal 控制总时长）。 */
export const DEFAULT_CONNECT_TIMEOUT_MS = 15_000;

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
  /** 桌面端连接超时（毫秒），默认 15000 */
  connectTimeoutMs?: number;
}

/** 创建 fetch 实现；依赖可注入，便于单元测试。 */
export function createAppFetch(deps: AppFetchDeps = {}): AppFetch {
  const desktop = deps.desktop ?? isDesktopApp;
  const loadNative = deps.loadNative ?? loadNativeFetch;
  const fallback = deps.fallback ?? ((input: string | URL, init?: RequestInit) => fetch(input, init));
  const connectTimeoutMs = deps.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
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

  return async (input: string | URL, init?: AppFetchInit): Promise<Response> => {
    if (!desktop()) return fallback(input, init);
    const native = await getNative();
    // 插件实现会就地删除 init 上的扩展字段（maxRedirections / connectTimeout 等），
    // 这里总是新建合并对象：既避免改写调用方对象，也给桌面端请求一个默认连接超时
    const nativeInit = { connectTimeout: connectTimeoutMs, ...(init ?? {}) } as Parameters<typeof native>[1];
    return native(input, nativeInit);
  };
}

/** 应用统一使用的 fetch：桌面端走原生通道，Web 端走浏览器 fetch。 */
export const appFetch: AppFetch = createAppFetch();
