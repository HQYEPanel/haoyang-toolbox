import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkForUpdate,
  initialUpdateState,
  installUpdate,
  resetUpdate,
  restartApp,
  updateStore,
  type AvailableUpdate,
  type DownloadEvent,
  type UpdaterDeps,
} from "./updater";

function makeUpdate(version = "0.51.0", notes = "release notes"): AvailableUpdate & {
  downloadAndInstall: ReturnType<typeof vi.fn>;
} {
  return {
    version,
    notes,
    downloadAndInstall: vi.fn(async (onEvent: (event: DownloadEvent) => void) => {
      onEvent({ event: "Started", data: { contentLength: 100 } });
      onEvent({ event: "Progress", data: { chunkLength: 30 } });
      onEvent({ event: "Progress", data: { chunkLength: 40 } });
      onEvent({ event: "Finished" });
    }),
  };
}

function makeDeps(update: AvailableUpdate | null = null, relaunch = vi.fn(async () => {})): {
  deps: UpdaterDeps;
  check: ReturnType<typeof vi.fn>;
  relaunch: ReturnType<typeof vi.fn>;
} {
  const check = vi.fn(async () => update);
  return { deps: { check, relaunch }, check, relaunch };
}

beforeEach(() => {
  resetUpdate();
});

describe("updater state machine", () => {
  it("没有可用更新时进入 latest", async () => {
    const { deps } = makeDeps(null);
    await checkForUpdate(deps);
    expect(updateStore.phase).toBe("latest");
    expect(updateStore.version).toBe("");
    expect(updateStore.error).toBe("");
  });

  it("发现新版本时进入 available 并保存版本与说明", async () => {
    const update = makeUpdate("0.51.0", "fixes");
    const { deps } = makeDeps(update);
    await checkForUpdate(deps);
    expect(updateStore.phase).toBe("available");
    expect(updateStore.version).toBe("0.51.0");
    expect(updateStore.notes).toBe("fixes");
    await installUpdate();
    expect(update.downloadAndInstall).toHaveBeenCalledTimes(1);
  });

  it("检查失败时进入 failed 并保留错误信息", async () => {
    const deps: UpdaterDeps = {
      check: async () => {
        throw new Error("network down");
      },
      relaunch: async () => {},
    };
    await checkForUpdate(deps);
    expect(updateStore.phase).toBe("failed");
    expect(updateStore.error).toBe("network down");

    const deps2: UpdaterDeps = {
      check: async () => {
        throw "plain string";
      },
      relaunch: async () => {},
    };
    await checkForUpdate(deps2);
    expect(updateStore.phase).toBe("failed");
    expect(updateStore.error).toBe("plain string");
  });

  it("未检查或未发现更新时 installUpdate 不动作", async () => {
    const update = makeUpdate();
    const { deps } = makeDeps(update);
    await installUpdate();
    expect(update.downloadAndInstall).not.toHaveBeenCalled();
    expect(updateStore.phase).toBe("idle");
    await checkForUpdate(deps);
    expect(update.downloadAndInstall).not.toHaveBeenCalled();
  });

  it("下载安装按事件推进进度并进入 ready", async () => {
    const progress: Array<number | null> = [];
    const update = makeUpdate();
    update.downloadAndInstall = vi.fn(async (onEvent: (event: DownloadEvent) => void) => {
      onEvent({ event: "Started", data: { contentLength: 100 } });
      progress.push(updateStore.progress);
      onEvent({ event: "Progress", data: { chunkLength: 30 } });
      progress.push(updateStore.progress);
      onEvent({ event: "Progress", data: { chunkLength: 40 } });
      progress.push(updateStore.progress);
      onEvent({ event: "Progress", data: { chunkLength: 80 } });
      progress.push(updateStore.progress);
      onEvent({ event: "Finished" });
      progress.push(updateStore.progress);
    });
    const { deps } = makeDeps(update);
    await checkForUpdate(deps);
    await installUpdate();
    expect(progress).toEqual([0, 30, 70, 100, 100]);
    expect(updateStore.phase).toBe("ready");
    expect(updateStore.progress).toBe(100);
    expect(updateStore.version).toBe("0.51.0");
  });

  it("总长度未知时进度为 null，完成后 ready 且为 100", async () => {
    const update = makeUpdate();
    update.downloadAndInstall = vi.fn(async (onEvent: (event: DownloadEvent) => void) => {
      onEvent({ event: "Started" });
      expect(updateStore.progress).toBeNull();
      onEvent({ event: "Progress", data: { chunkLength: 5 } });
      expect(updateStore.progress).toBeNull();
    });
    const { deps } = makeDeps(update);
    await checkForUpdate(deps);
    await installUpdate();
    expect(updateStore.phase).toBe("ready");
    expect(updateStore.progress).toBe(100);
  });

  it("下载安装失败时进入 failed 并保留版本", async () => {
    const update = makeUpdate();
    update.downloadAndInstall = vi.fn(async () => {
      throw new Error("signature mismatch");
    });
    const { deps } = makeDeps(update);
    await checkForUpdate(deps);
    await installUpdate();
    expect(updateStore.phase).toBe("failed");
    expect(updateStore.error).toBe("signature mismatch");
    expect(updateStore.version).toBe("0.51.0");
  });

  it("检查进行中重复点击不会重入", async () => {
    let release: (value: AvailableUpdate | null) => void = () => {};
    const check = vi.fn(
      () =>
        new Promise<AvailableUpdate | null>((resolve) => {
          release = resolve;
        })
    );
    const deps: UpdaterDeps = { check, relaunch: async () => {} };
    const first = checkForUpdate(deps);
    expect(updateStore.phase).toBe("checking");
    await checkForUpdate(deps);
    expect(check).toHaveBeenCalledTimes(1);
    release(null);
    await first;
    expect(updateStore.phase).toBe("latest");
  });

  it("重启应用调用 relaunch，失败时进入 failed", async () => {
    const okRelaunch = vi.fn(async () => {});
    await restartApp({ check: async () => null, relaunch: okRelaunch });
    expect(okRelaunch).toHaveBeenCalledTimes(1);
    expect(updateStore.phase).not.toBe("failed");

    await restartApp({
      check: async () => null,
      relaunch: async () => {
        throw new Error("relaunch denied");
      },
    });
    expect(updateStore.phase).toBe("failed");
    expect(updateStore.error).toBe("relaunch denied");
  });

  it("resetUpdate 回到初始状态并清空待安装更新", async () => {
    const update = makeUpdate();
    update.downloadAndInstall = vi.fn(async () => {});
    const { deps } = makeDeps(update);
    await checkForUpdate(deps);
    expect(updateStore.phase).toBe("available");
    resetUpdate();
    expect(updateStore).toEqual(initialUpdateState());
    await installUpdate();
    expect(update.downloadAndInstall).not.toHaveBeenCalled();
  });
});
