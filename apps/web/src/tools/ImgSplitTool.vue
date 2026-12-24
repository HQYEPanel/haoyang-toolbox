<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS, splitRects } from "@haoyang/image-tools";
import { triggerDownload } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const dir = ref<"v" | "h">("v");
const count = ref("3");
const tiles = ref<string[]>([]);

function paint(): void {
  const source = image.value;
  if (!source) return;
  const pieces = Number(count.value);
  if (!Number.isInteger(pieces) || pieces < 2 || pieces > 8) {
    tiles.value = [];
    error.value = t("tools.imgsplit.invalid");
    return;
  }
  const W = source.naturalWidth || source.width;
  const H = source.naturalHeight || source.height;
  const rects = splitRects(W, H, pieces, dir.value);
  tiles.value = rects.map((rect) => {
    const canvas = document.createElement("canvas");
    canvas.width = rect.sw;
    canvas.height = rect.sh;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.drawImage(source, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);
    return canvas.toDataURL("image/png");
  });
  error.value = "";
}

const { fileInput, image, error, pick, onFile, reset: resetImage } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.imgsplit.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async () => {
    tiles.value = [];
    paint();
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;

function reset(): void {
  tiles.value = [];
  error.value = "";
  resetImage();
}

watch([dir, count], paint);

function downloadTile(url: string, index: number): void {
  triggerDownload(url, `split-${index + 1}.png`);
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
      <p class="hy-note">{{ t("tools.imgsplit.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="imgsplit-dir">{{ t("tools.imgsplit.dir") }}</label>
          <select id="imgsplit-dir" v-model="dir" class="hy-select">
            <option value="v">{{ t("tools.imgsplit.vertical") }}</option>
            <option value="h">{{ t("tools.imgsplit.horizontal") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="imgsplit-count">{{ t("tools.imgsplit.count") }}</label>
          <select id="imgsplit-count" v-model="count" class="hy-select">
            <option v-for="item in ['2', '3', '4', '5', '6', '8']" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!tiles.length" @click="downloadAll">
            {{ t("tools.imgsplit.downloadAll") }}
          </button>
        </div>
      </div>
      <div v-if="tiles.length" class="hy-tiles" :class="dir === 'v' ? 'hy-tiles--3' : 'hy-tiles--4'">
        <button
          v-for="(url, index) in tiles"
          :key="index"
          type="button"
          class="hy-tile"
          :title="`split-${index + 1}.png`"
          @click="downloadTile(url, index)"
        >
          <img :src="url" :alt="`split-${index + 1}`" />
        </button>
      </div>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
