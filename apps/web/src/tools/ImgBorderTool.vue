<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { parseHexColor } from "@haoyang/file-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const width = ref(24);
const color = ref("#16baaa");

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.imgborder.tooLarge"),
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
  const edge = Math.max(1, Math.min(200, Math.round(Number(width.value) || 24)));
  const hex = parseHexColor(color.value)?.hex ?? "#16baaa";
  const W = source.naturalWidth || source.width;
  const H = source.naturalHeight || source.height;
  const canvas = document.createElement("canvas");
  canvas.width = W + edge * 2;
  canvas.height = H + edge * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, edge, edge);
  const next = await canvasToBlob(canvas, "image/png");
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

watch([width, color], () => {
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
      <p class="hy-note">{{ t("tools.imgborder.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="imgborder-width">{{ t("tools.imgborder.width") }} · <span class="hy-code">{{ width }}</span></label>
          <input id="imgborder-width" v-model.number="width" class="hy-range" type="range" min="4" max="80" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="imgborder-color">{{ t("tools.imgborder.color") }}</label>
          <input id="imgborder-color" v-model="color" class="hy-input" type="color" style="width: 64px; padding: 4px" />
        </div>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('border.png')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgborder.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
