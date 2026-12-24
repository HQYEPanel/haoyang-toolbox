<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  formatBytes,
  formatToExtension,
  IMAGE_LIMITS,
  isImageFile,
  type ConvertFormat,
} from "@haoyang/image-tools";
import { canvasToBlob, loadImageFile, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const fileInput = ref<HTMLInputElement | null>(null);
const sourceImage = ref<HTMLImageElement | null>(null);
const format = ref<ConvertFormat>("image/jpeg");
const quality = ref(0.9);
const preview = ref("");
const info = ref("");
const error = ref("");
let hasOutput = false;

function pick(): void {
  fileInput.value?.click();
}

function revokePreview(): void {
  if (preview.value) {
    URL.revokeObjectURL(preview.value);
    preview.value = "";
  }
}

let renderSeq = 0;

async function render(): Promise<void> {
  const seq = ++renderSeq;
  const image = sourceImage.value;
  if (!image) return;
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  if (format.value === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(image, 0, 0);
  const rawQuality = Number(quality.value);
  const q = Number.isFinite(rawQuality) ? Math.min(1, Math.max(0.4, rawQuality)) : 0.9;
  const blob = await canvasToBlob(canvas, format.value, q);
  if (seq !== renderSeq || !sourceImage.value) return;
  revokePreview();
  preview.value = URL.createObjectURL(blob);
  hasOutput = true;
  info.value = `${formatBytes(blob.size)} · ${canvas.width}×${canvas.height}`;
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  if (!isImageFile(file)) {
    error.value = t("tools.image-convert.invalid");
    return;
  }
  if (file.size > IMAGE_LIMITS.convert) {
    error.value = t("tools.image-convert.tooLarge");
    return;
  }
  error.value = "";
  try {
    sourceImage.value = await loadImageFile(file);
    await render();
  } catch {
    error.value = t("tools.image-convert.failed");
  }
}

function clearAll(): void {
  renderSeq += 1;
  sourceImage.value = null;
  revokePreview();
  info.value = "";
  error.value = "";
  hasOutput = false;
}

function download(): void {
  if (!hasOutput || !preview.value) return;
  triggerDownload(preview.value, `image.${formatToExtension(format.value)}`);
}

watch([format, quality], () => {
  if (!sourceImage.value) return;
  void render().catch(() => {
    error.value = t("tools.image-convert.failed");
  });
});

onBeforeUnmount(revokePreview);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="!sourceImage && !error"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>

      <input
        ref="fileInput"
        class="hy-hidden-input"
        type="file"
        accept="image/*"
        tabindex="-1"
        @change="onFile"
      />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ preview ? t("tools.image-convert.rechoose") : t("tools.image-convert.choose") }}
        </button>
      </div>

      <div class="hy-form-row">
        <div class="hy-field">
          <label for="imgfmt-format">{{ t("tools.image-convert.format") }}</label>
          <select id="imgfmt-format" v-model="format" class="hy-select">
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>
        <div class="hy-field">
          <label for="imgfmt-quality">
            {{ t("tools.image-convert.quality") }}
            <span class="hy-code">{{ quality.toFixed(2) }}</span>
          </label>
          <input
            id="imgfmt-quality"
            v-model.number="quality"
            class="hy-range"
            type="range"
            min="0.4"
            max="1"
            step="0.05"
            :disabled="format === 'image/png'"
          />
        </div>
      </div>

      <p class="hy-note">{{ t("tools.image-convert.hint") }}</p>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img
        v-if="preview"
        class="hy-preview"
        :src="preview"
        :alt="t('tools.image-convert.preview')"
      />
      <p v-if="info" class="hy-meta-line">{{ info }}</p>
      <p v-else-if="!error" class="hy-note">{{ t("tools.image-convert.hint") }}</p>
    </section>
  </div>
</template>
