<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const radius = ref(18);

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.imground.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async () => {
    await paint();
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;

let paintSeq = 0;

async function paint(): Promise<void> {
  const seq = ++paintSeq;
  const source = image.value;
  if (!source) return;
  const W = source.naturalWidth || source.width;
  const H = source.naturalHeight || source.height;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const raw = Math.round((Math.min(W, H) * Number(radius.value)) / 200);
  const rad = Math.max(0, Math.min(raw, Math.min(W, H) / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(0, 0, W, H, rad);
  } else {
    ctx.moveTo(rad, 0);
    ctx.arcTo(W, 0, W, H, rad);
    ctx.arcTo(W, H, 0, H, rad);
    ctx.arcTo(0, H, 0, 0, rad);
    ctx.arcTo(0, 0, W, 0, rad);
    ctx.closePath();
  }
  ctx.clip();
  ctx.drawImage(source, 0, 0);
  const next = await canvasToBlob(canvas, "image/png");
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

watch(radius, () => {
  if (image.value) void paint().catch(() => {});
});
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
      <p class="hy-note">{{ t("tools.imground.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="imground-radius">{{ t("tools.imground.radius") }} · <span class="hy-code">{{ radius }}</span></label>
        <input id="imground-radius" v-model.number="radius" class="hy-range" type="range" min="0" max="50" step="1" />
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('round.png')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imground.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
