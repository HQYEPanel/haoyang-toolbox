import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppFetch, isDesktopApp } from "./nativeFetch";

function fakeResponse(body: string, status = 200): Response {
  return new Response(body, { status });
}

describe("desktop-aware fetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("detects Tauri via __TAURI_INTERNALS__ on window", () => {
    vi.stubGlobal("window", {});
    expect(isDesktopApp()).toBe(false);
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(isDesktopApp()).toBe(true);
  });

  it("uses browser fallback on the web and never loads the native plugin", async () => {
    const fallback = vi.fn(async (input: string | URL, _init?: RequestInit) => fakeResponse(`web:${String(input)}`));
    const loadNative = vi.fn();
    const appFetch = createAppFetch({ desktop: () => false, loadNative, fallback });
    const res = await appFetch("https://example.com/a", { method: "GET" });
    expect(await res.text()).toBe("web:https://example.com/a");
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(fallback.mock.calls[0]?.[1]).toMatchObject({ method: "GET" });
    expect(loadNative).not.toHaveBeenCalled();
  });

  it("routes desktop requests through the native fetch and caches the loader", async () => {
    const native = vi.fn(async (input: URL | Request | string, init?: RequestInit) =>
      fakeResponse(`native:${String(input)}:${init?.method ?? "GET"}`, 201),
    );
    const loadNative = vi.fn(async () => native as unknown as typeof import("@tauri-apps/plugin-http").fetch);
    const fallback = vi.fn();
    const appFetch = createAppFetch({ desktop: () => true, loadNative, fallback });

    const first = await appFetch("https://example.com/x", { method: "HEAD" });
    const second = await appFetch("https://example.com/y");
    expect(await first.text()).toBe("native:https://example.com/x:HEAD");
    expect(second.status).toBe(201);
    expect(loadNative).toHaveBeenCalledTimes(1);
    expect(fallback).not.toHaveBeenCalled();
    // 桌面端默认带连接超时
    expect(native.mock.calls[0]?.[1]).toMatchObject({ method: "HEAD", connectTimeout: 15000 });
  });

  it("lets callers override the desktop connect timeout", async () => {
    const native = vi.fn(async (_input: URL | Request | string, _init?: RequestInit) => fakeResponse("ok"));
    const appFetch = createAppFetch({
      desktop: () => true,
      loadNative: async () => native as unknown as typeof import("@tauri-apps/plugin-http").fetch,
      connectTimeoutMs: 5000,
    });
    await appFetch("https://example.com/slow", { connectTimeout: 2500 });
    await appFetch("https://example.com/default");
    expect(native.mock.calls[0]?.[1]).toMatchObject({ connectTimeout: 2500 });
    expect(native.mock.calls[1]?.[1]).toMatchObject({ connectTimeout: 5000 });
  });

  it("passes a shallow copy of init so caller options are not mutated", async () => {
    const native = vi.fn(async (_input: URL | Request | string, init?: RequestInit) => {
      // 模拟插件实现：就地删除扩展字段
      delete (init as Record<string, unknown>).maxRedirections;
      return fakeResponse("ok");
    });
    const appFetch = createAppFetch({
      desktop: () => true,
      loadNative: async () => native as unknown as typeof import("@tauri-apps/plugin-http").fetch,
    });
    const init: RequestInit & { maxRedirections?: number } = { method: "GET", maxRedirections: 5 };
    await appFetch("https://example.com/", init);
    expect(init.maxRedirections).toBe(5);
    expect(init.method).toBe("GET");
  });

  it("propagates native errors and allows a later retry after load failure", async () => {
    let attempts = 0;
    const native = vi.fn(async () => fakeResponse("ok"));
    const loadNative = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("plugin unavailable");
      return native as unknown as typeof import("@tauri-apps/plugin-http").fetch;
    });
    const appFetch = createAppFetch({ desktop: () => true, loadNative });
    await expect(appFetch("https://example.com/")).rejects.toThrow("plugin unavailable");
    expect(await (await appFetch("https://example.com/")).text()).toBe("ok");
    expect(loadNative).toHaveBeenCalledTimes(2);

    const failing = createAppFetch({
      desktop: () => true,
      loadNative: async () =>
        (async () => {
          throw new Error("url not allowed on the configured scope");
        }) as unknown as typeof import("@tauri-apps/plugin-http").fetch,
    });
    await expect(failing("file:///etc/passwd")).rejects.toThrow("url not allowed");
  });
});
