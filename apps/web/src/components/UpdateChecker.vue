<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { isDesktopApp } from "../tools/nativeFetch";
import {
  checkForUpdate,
  installUpdate,
  resetUpdate,
  restartApp,
  updateStore,
  type UpdaterDeps,
} from "../updater";

const { t } = useI18n();
const desktop = isDesktopApp();
const busy = computed(() => updateStore.phase === "checking" || updateStore.phase === "downloading");
const open = computed(() => updateStore.phase !== "idle");

// 仅在桌面端创建依赖；插件模块按需动态加载，不影响 Web 构建
function createDeps(): UpdaterDeps {
  return {
    async check() {
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      if (!update) return null;
      return {
        version: update.version,
        notes: update.body ?? "",
        downloadAndInstall: (onEvent) =>
          update.downloadAndInstall((event) => {
            if (event.event === "Started") {
              onEvent({ event: "Started", data: { contentLength: event.data.contentLength } });
            } else if (event.event === "Progress") {
              onEvent({ event: "Progress", data: { chunkLength: event.data.chunkLength } });
            } else {
              onEvent({ event: "Finished" });
            }
          }),
      };
    },
    async relaunch() {
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },
  };
}

const deps = desktop ? createDeps() : null;

async function onCheck(): Promise<void> {
  if (deps) await checkForUpdate(deps);
}

async function onInstall(): Promise<void> {
  await installUpdate();
}

async function onRestart(): Promise<void> {
  if (deps) await restartApp(deps);
}

function onClose(): void {
  if (!busy.value) resetUpdate();
}
</script>

<template>
  <span v-if="desktop" class="hy-update">
    <button type="button" class="hy-update__btn" :disabled="busy" @click="onCheck">
      {{ t("common.update.check") }}
    </button>
    <span v-if="open" class="hy-update__panel" role="status" aria-live="polite">
      <template v-if="updateStore.phase === 'checking'">{{ t("common.update.checking") }}</template>
      <template v-else-if="updateStore.phase === 'latest'">{{ t("common.update.latest") }}</template>
      <template v-else-if="updateStore.phase === 'available'">
        {{ t("common.update.available", { version: updateStore.version }) }}
        <button type="button" class="hy-btn hy-btn--primary" @click="onInstall">
          {{ t("common.update.install") }}
        </button>
      </template>
      <template v-else-if="updateStore.phase === 'downloading'">
        {{ t("common.update.downloading", { percent: updateStore.progress ?? 0 }) }}
      </template>
      <template v-else-if="updateStore.phase === 'ready'">
        {{ t("common.update.ready") }}
        <button type="button" class="hy-btn hy-btn--primary" @click="onRestart">
          {{ t("common.update.restart") }}
        </button>
      </template>
      <template v-else-if="updateStore.phase === 'failed'">
        {{ t("common.update.failed", { message: updateStore.error }) }}
      </template>
      <button v-if="!busy" type="button" class="hy-btn hy-btn--ghost" @click="onClose">
        {{ t("common.update.close") }}
      </button>
    </span>
  </span>
</template>
