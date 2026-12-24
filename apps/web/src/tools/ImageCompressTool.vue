<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcScaledSize,
  formatBytes,
  formatToExtension,
  IMAGE_LIMITS,
  isImageFile,
} from "@haoyang/image-tools";
import { canvasToBlob, loadImageFile, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const fileInput = ref<HTMLInputElement | null>(null);
const sourceImage = ref<HTMLImageElement | null>(null);
const sourceSize = ref(0);
const quality = ref(0.8);
const maxEdge = ref(1600);
const format = ref<"image/jpeg" | "image/webp">("image/jpeg");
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
  const rawQuality = Number(quality.value);
  const q = Number.isFinite(rawQuality) ? Math.min(1, Math.max(0.1, rawQuality)) : 0.8;
  const rawEdge = Number(maxEdge.value);
  const edge = Number.isFinite(rawEdge) && rawEdge > 0 ? rawEdge : 1600;
  const size = calcScaledSize(image.naturalWidth || image.width, image.naturalHeight || image.height, edge);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  if (format.value === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
  }
  ctx.drawImage(image, 0, 0, size.width, size.height);
  const blob = await canvasToBlob(canvas, format.value, q);
  if (seq !== renderSeq || !sourceImage.value) return;
  revokePreview();
  preview.value = URL.createObjectURL(blob);
  hasOutput = true;
  info.value = t("tools.image-compress.info", {
    from: formatBytes(sourceSize.value),
    to: formatBytes(blob.size),
    width: size.width,
    height: size.height,
  });
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  if (!isImageFile(file)) {
    error.value = t("tools.image-compress.invalid");
    return;
  }
  if (file.size > IMAGE_LIMITS.compress) {
    error.value = t("tools.image-compress.tooLarge");
    return;
  }
  error.value = "";
  try {
    const image = await loadImageFile(file);
    sourceImage.value = image;
    sourceSize.value = file.size;
    await render();
  } catch {
    error.value = t("tools.image-compress.failed");
  }
}

function clearAll(): void {
  renderSeq += 1;
  sourceImage.value = null;
  sourceSize.value = 0;
  revokePreview();
  info.value = "";
  error.value = "";
  hasOutput = false;
}

function download(): void {
  if (!hasOutput || !preview.value) return;
  triggerDownload(preview.value, `compressed.${formatToExtension(format.value)}`);
}

watch([quality, maxEdge, format], () => {
  if (!sourceImage.value) return;
  void render().catch(() => {
    error.value = t("tools.image-compress.failed");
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
          {{ preview ? t("tools.image-compress.rechoose") : t("tools.image-compress.choose") }}
        </button>
      </div>

      <div class="hy-form-row">
        <div class="hy-field">
          <label for="imgc-quality">{{ t("tools.image-compress.quality") }}</label>
          <input
            id="imgc-quality"
            v-model.number="quality"
            class="hy-input"
            type="number"
            min="0.1"
            max="1"
            step="0.05"
          />
        </div>
        <div class="hy-field">
          <label for="imgc-max">{{ t("tools.image-compress.maxWidth") }}</label>
          <input
            id="imgc-max"
            v-model.number="maxEdge"
            class="hy-input"
            type="number"
            min="100"
            max="8000"
            step="50"
          />
        </div>
        <div class="hy-field">
          <label for="imgc-format">{{ t("tools.image-compress.format") }}</label>
          <select id="imgc-format" v-model="format" class="hy-select">
            <option value="image/jpeg">JPEG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>
      </div>

      <p class="hy-note">{{ t("tools.image-compress.hint") }}</p>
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
        :alt="t('tools.image-compress.preview')"
      />
      <p v-if="info" class="hy-meta-line">{{ info }}</p>
      <p v-else-if="!error" class="hy-note">{{ t("tools.image-compress.hint") }}</p>
    </section>
  </div>
</template>
