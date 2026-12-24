<script setup lang="ts">
import { reactive, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const FILTERS = [
  { key: "brightness", min: 40, max: 180, fallback: 100 },
  { key: "contrast", min: 40, max: 180, fallback: 100 },
  { key: "saturate", min: 0, max: 250, fallback: 100 },
  { key: "sepia", min: 0, max: 100, fallback: 0 },
  { key: "invert", min: 0, max: 100, fallback: 0 },
  { key: "hue", min: 0, max: 360, fallback: 0 },
] as const;

const values = reactive<Record<string, number>>({
  brightness: 100,
  contrast: 100,
  saturate: 100,
  sepia: 0,
  invert: 0,
  hue: 0,
});

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.imgfilter.tooLarge"),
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
  const canvas = document.createElement("canvas");
  canvas.width = source.naturalWidth || source.width;
  canvas.height = source.naturalHeight || source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.filter = `brightness(${values.brightness}%) contrast(${values.contrast}%) saturate(${values.saturate}%) sepia(${values.sepia}%) invert(${values.invert}%) hue-rotate(${values.hue}deg)`;
  ctx.drawImage(source, 0, 0);
  const next = await canvasToBlob(canvas, "image/png");
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

function resetFilters(): void {
  for (const item of FILTERS) values[item.key] = item.fallback;
}

watch(values, () => {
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
      <p class="hy-note">{{ t("tools.imgfilter.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div v-for="item in FILTERS" :key="item.key" class="hy-field" style="flex: 1 1 150px">
          <label :for="`imgfilter-${item.key}`">
            {{ t(`tools.imgfilter.${item.key}`) }} · <span class="hy-code">{{ values[item.key] }}</span>
          </label>
          <input
            :id="`imgfilter-${item.key}`"
            v-model.number="values[item.key]"
            class="hy-range"
            type="range"
            :min="item.min"
            :max="item.max"
            step="1"
          />
        </div>
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :disabled="!image" @click="resetFilters">
          {{ t("common.tool.actions.reset") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('filter.png')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgfilter.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
