<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { gridRects, IMAGE_LIMITS } from "@haoyang/image-tools";
import { triggerDownload } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const tiles = ref<string[]>([]);

const { fileInput, image, error, pick, onFile, reset: resetImage } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.imggrid.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async (loaded) => {
    tiles.value = [];
    const W = loaded.naturalWidth || loaded.width;
    const H = loaded.naturalHeight || loaded.height;
    const rects = gridRects(W, H, 3, 3);
    tiles.value = rects.map((rect) => {
      const canvas = document.createElement("canvas");
      canvas.width = rect.sw;
      canvas.height = rect.sh;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.drawImage(loaded, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);
      return canvas.toDataURL("image/png");
    });
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;

function reset(): void {
  tiles.value = [];
  resetImage();
}

function downloadTile(url: string, index: number): void {
  triggerDownload(url, `grid-${index + 1}.png`);
}

function downloadAll(): void {
  tiles.value.forEach((url, index) => {
    window.setTimeout(() => downloadTile(url, index), index * 180);
  });
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!image && !error" @click="reset">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.imggrid.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!tiles.length" @click="downloadAll">
            {{ t("tools.imggrid.downloadAll") }}
          </button>
        </div>
      </div>
      <div v-if="tiles.length" class="hy-tiles hy-tiles--3">
        <button
          v-for="(url, index) in tiles"
          :key="index"
          type="button"
          class="hy-tile"
          :title="`grid-${index + 1}.png`"
          @click="downloadTile(url, index)"
        >
          <img :src="url" :alt="`grid-${index + 1}`" />
        </button>
      </div>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
