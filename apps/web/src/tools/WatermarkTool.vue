<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

type Position = "br" | "bl" | "tr" | "tl" | "center";

const text = ref("HAOYANG");
const position = ref<Position>("br");
const opacity = ref(0.45);

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.watermark.tooLarge"),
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
  ctx.drawImage(source, 0, 0);
  const size = Math.max(16, Math.round(Math.min(W, H) / 18));
  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = `rgba(255,255,255,${opacity.value})`;
  ctx.strokeStyle = `rgba(0,0,0,${Math.min(0.55, opacity.value + 0.15)})`;
  ctx.lineWidth = Math.max(1, Math.round(size / 12));
  const label = text.value.trim() || "HAOYANG";
  const metrics = ctx.measureText(label);
  const pad = size;
  let x = pad;
  let y = pad + size;
  if (position.value === "br") {
    x = W - metrics.width - pad;
    y = H - pad;
  } else if (position.value === "bl") {
    y = H - pad;
  } else if (position.value === "tr") {
    x = W - metrics.width - pad;
  } else if (position.value === "center") {
    x = (W - metrics.width) / 2;
    y = H / 2;
  }
  ctx.strokeText(label, x, y);
  ctx.fillText(label, x, y);
  const next = await canvasToBlob(canvas, "image/jpeg", 0.92);
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

watch([text, position, opacity], () => {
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
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="watermark-text">{{ t("tools.watermark.text") }}</label>
        <input
          id="watermark-text"
          v-model="text"
          class="hy-input"
          type="text"
          spellcheck="false"
          :aria-label="t('tools.watermark.text')"
        />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="watermark-pos">{{ t("tools.watermark.position") }}</label>
          <select id="watermark-pos" v-model="position" class="hy-select">
            <option value="br">{{ t("tools.watermark.br") }}</option>
            <option value="bl">{{ t("tools.watermark.bl") }}</option>
            <option value="tr">{{ t("tools.watermark.tr") }}</option>
            <option value="tl">{{ t("tools.watermark.tl") }}</option>
            <option value="center">{{ t("tools.watermark.center") }}</option>
          </select>
        </div>
        <div class="hy-field">
          <label for="watermark-opacity">
            {{ t("tools.watermark.opacity") }} · <span class="hy-code">{{ opacity.toFixed(2) }}</span>
          </label>
          <input
            id="watermark-opacity"
            v-model.number="opacity"
            class="hy-range"
            type="range"
            min="0.15"
            max="0.9"
            step="0.05"
          />
        </div>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <p v-if="!preview && !error" class="hy-note">{{ t("tools.watermark.hint") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('watermark.jpg')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.watermark.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
