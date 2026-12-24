<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS, mosaicImageData } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const x = ref(0);
const y = ref(0);
const width = ref(0);
const height = ref(0);
const block = ref(18);

let workCanvas: HTMLCanvasElement | null = null;

async function refresh(): Promise<void> {
  if (!workCanvas) return;
  showBlob(await canvasToBlob(workCanvas, "image/png"));
}

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.imgmosaic.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async (loaded) => {
    const W = loaded.naturalWidth || loaded.width;
    const H = loaded.naturalHeight || loaded.height;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(loaded, 0, 0);
    workCanvas = canvas;
    x.value = Math.round(W * 0.2);
    y.value = Math.round(H * 0.35);
    width.value = Math.round(W * 0.55);
    height.value = Math.round(H * 0.22);
    await refresh();
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;
void image;

async function apply(): Promise<void> {
  const canvas = workCanvas;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  const rx = Number(x.value);
  const ry = Number(y.value);
  const rw = Number(width.value);
  const rh = Number(height.value);
  if (![rx, ry, rw, rh].every(Number.isFinite) || rw < 2 || rh < 2) {
    error.value = t("tools.imgmosaic.invalid");
    return;
  }
  if (rx + rw <= 0 || ry + rh <= 0 || rx >= canvas.width || ry >= canvas.height) {
    error.value = t("tools.imgmosaic.invalid");
    return;
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  mosaicImageData(pixels, rx, ry, rw, rh, Number(block.value));
  ctx.putImageData(pixels, 0, 0);
  error.value = "";
  try {
    await refresh();
  } catch {
    error.value = t("common.tool.crashed");
  }
}

function clearAll(): void {
  workCanvas = null;
  reset();
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="!image && !error" @click="clearAll">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.imgmosaic.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="imgmosaic-rect">{{ t("tools.imgmosaic.rect") }}</label>
        <div class="hy-grid-4">
          <label class="hy-mini-field">
            <span>{{ t("tools.imgmosaic.x") }}</span>
            <input v-model.number="x" class="hy-input" type="number" min="0" step="1" />
          </label>
          <label class="hy-mini-field">
            <span>{{ t("tools.imgmosaic.y") }}</span>
            <input v-model.number="y" class="hy-input" type="number" min="0" step="1" />
          </label>
          <label class="hy-mini-field">
            <span>{{ t("tools.imgmosaic.width") }}</span>
            <input v-model.number="width" class="hy-input" type="number" min="2" step="1" />
          </label>
          <label class="hy-mini-field">
            <span>{{ t("tools.imgmosaic.height") }}</span>
            <input v-model.number="height" class="hy-input" type="number" min="2" step="1" />
          </label>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="imgmosaic-block">
          {{ t("tools.imgmosaic.block") }} · <span class="hy-code">{{ block }}</span>
        </label>
        <input id="imgmosaic-block" v-model.number="block" class="hy-range" type="range" min="6" max="48" step="1" />
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="!image" @click="apply">
          {{ t("tools.imgmosaic.apply") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('mosaic.png')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgmosaic.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
