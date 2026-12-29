/**
 * 桌面端自动更新状态机（仅 Tauri 环境由界面调用）：
 * 通过注入的 UpdaterDeps 调用 @tauri-apps/plugin-updater 检查与下载安装更新，
 * 通过 @tauri-apps/plugin-process 重启应用。Web 端不会加载实际依赖。
 */
import { reactive } from "vue";

export type UpdatePhase = "idle" | "checking" | "latest" | "available" | "downloading" | "ready" | "failed";

export type DownloadEvent =
  | { event: "Started"; data?: { contentLength?: number } }
  | { event: "Progress"; data?: { chunkLength?: number } }
  | { event: "Finished" };

export interface AvailableUpdate {
  version: string;
  notes?: string;
  downloadAndInstall(onEvent: (event: DownloadEvent) => void): Promise<void>;
}

export interface UpdaterDeps {
  check(): Promise<AvailableUpdate | null>;
  relaunch(): Promise<void>;
}

export interface UpdateState {
  phase: UpdatePhase;
  version: string;
  notes: string;
  /** 下载进度（0–100）；总长度未知时为 null */
  progress: number | null;
  error: string;
}

export function initialUpdateState(): UpdateState {
  return { phase: "idle", version: "", notes: "", progress: null, error: "" };
}

export const updateStore = reactive<UpdateState>(initialUpdateState());

let pendingUpdate: AvailableUpdate | null = null;

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  const text = String(error ?? "").trim();
  return text || "unknown error";
}

function apply(next: UpdateState): void {
  updateStore.phase = next.phase;
  updateStore.version = next.version;
  updateStore.notes = next.notes;
  updateStore.progress = next.progress;
  updateStore.error = next.error;
}

export async function checkForUpdate(deps: UpdaterDeps): Promise<void> {
  if (updateStore.phase === "checking" || updateStore.phase === "downloading") return;
  pendingUpdate = null;
  apply({ phase: "checking", version: "", notes: "", progress: null, error: "" });
  try {
    const update = await deps.check();
    if (!update) {
      apply({ phase: "latest", version: "", notes: "", progress: null, error: "" });
      return;
    }
    pendingUpdate = update;
    apply({
      phase: "available",
      version: update.version,
      notes: update.notes ?? "",
      progress: null,
      error: "",
    });
  } catch (error) {
    apply({ phase: "failed", version: "", notes: "", progress: null, error: errorMessage(error) });
  }
}

export async function installUpdate(): Promise<void> {
  const update = pendingUpdate;
  if (!update || updateStore.phase !== "available") return;
  const version = updateStore.version;
  const notes = updateStore.notes;
  let total = 0;
  let received = 0;
  updateStore.phase = "downloading";
  updateStore.progress = null;
  updateStore.error = "";
  try {
    await update.downloadAndInstall((event) => {
      if (event.event === "Started") {
        total = event.data?.contentLength ?? 0;
        received = 0;
        updateStore.progress = total > 0 ? 0 : null;
      } else if (event.event === "Progress") {
        received += event.data?.chunkLength ?? 0;
        if (total > 0) updateStore.progress = Math.min(100, Math.round((received / total) * 100));
      } else {
        updateStore.progress = 100;
      }
    });
    apply({ phase: "ready", version, notes, progress: 100, error: "" });
  } catch (error) {
    apply({ phase: "failed", version, notes, progress: null, error: errorMessage(error) });
  }
}

export async function restartApp(deps: UpdaterDeps): Promise<void> {
  try {
    await deps.relaunch();
  } catch (error) {
    updateStore.phase = "failed";
    updateStore.error = errorMessage(error);
  }
}

export function resetUpdate(): void {
  pendingUpdate = null;
  apply(initialUpdateState());
}
