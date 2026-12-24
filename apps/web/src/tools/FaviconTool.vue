<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS, isImageFile } from "@haoyang/image-tools";
import { loadImageFile, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const SIZES = ["32", "64", "180", "512"];

const text = ref("V");
const size = ref("64");
const bg = ref("#16baaa");
const fg = ref("#ffffff");
const preview = ref("");
const error = ref("");

const fileInput = ref<HTMLInputElement | null>(null);
let image: HTMLImageElement | null = null;

function safeColor(value: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function paint(): void {
  const edge = Math.max(16, Math.min(512, Number(size.value) || 64));
  const canvas = document.createElement("canvas");
  canvas.width = edge;
  canvas.height = edge;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const radius = edge * 0.18;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.arcTo(edge, 0, edge, edge, radius);
  ctx.arcTo(edge, edge, 0, edge, radius);
  ctx.arcTo(0, edge, 0, 0, radius);
  ctx.arcTo(0, 0, edge, 0, radius);
  ctx.closePath();
  ctx.fillStyle = safeColor(bg.value, "#16baaa");
  ctx.fill();
  ctx.clip();
  if (image) {
    const scale = Math.max(edge / image.width, edge / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, (edge - w) / 2, (edge - h) / 2, w, h);
  } else {
    ctx.fillStyle = safeColor(fg.value, "#ffffff");
    ctx.font = `bold ${Math.round(edge * 0.52)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text.value.slice(0, 2) || "V", edge / 2, edge / 2 + edge * 0.03);
  }
  preview.value = canvas.toDataURL("image/png");
}

watch([text, size, bg, fg], paint, { immediate: true });

function choose(): void {
  fileInput.value?.click();
}

function onFile(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!isImageFile(file)) {
    error.value = t("common.tool.badImage");
    return;
  }
  if (file.size > IMAGE_LIMITS.convert) {
    error.value = t("common.tool.tooLarge");
    return;
  }
  error.value = "";
  void loadImageFile(file)
    .then((loaded) => {
      image = loaded;
      paint();
    })
    .catch(() => {
      image = null;
      error.value = t("common.tool.badImage");
      paint();
    });
}

function clearImage(): void {
  image = null;
  error.value = "";
  paint();
}

function download(): void {
  if (preview.value) triggerDownload(preview.value, "favicon.png");
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.favicon.hint") }}</p>
      <div class="fav-fields">
        <div class="hy-field hy-field--plain">
          <label for="favicon-text">{{ t("tools.favicon.text") }}</label>
          <input id="favicon-text" v-model="text" class="hy-input" type="text" maxlength="2" autocomplete="off" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="favicon-size">{{ t("tools.favicon.size") }}</label>
          <select id="favicon-size" v-model="size" class="hy-select">
            <option v-for="item in SIZES" :key="item" :value="item">{{ item }}px</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="favicon-bg">{{ t("tools.favicon.bg") }}</label>
          <input id="favicon-bg" v-model="bg" class="fav-swatch" type="color" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="favicon-fg">{{ t("tools.favicon.fg") }}</label>
          <input id="favicon-fg" v-model="fg" class="fav-swatch" type="color" />
        </div>
      </div>
      <div class="fav-actions">
        <input
          ref="fileInput"
          id="favicon-file"
          class="fav-native"
          type="file"
          accept="image/*"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--ghost" @click="choose">{{ t("common.tool.actions.choose") }}</button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="clearImage">{{ t("common.tool.actions.clear") }}</button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="!preview" @click="download">
          {{ t("common.tool.actions.download") }}
        </button>
      </div>
      <div class="fav-preview-wrap">
        <img v-if="preview" id="favicon-preview" class="fav-preview" :src="preview" alt="" />
        <p v-else class="hy-note">—</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fav-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.fav-swatch {
  width: 100%;
  height: 38px;
  padding: 0;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: none;
  cursor: pointer;
}
.fav-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.fav-native {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}
.fav-preview-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 150px;
  padding: 12px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.fav-preview {
  width: 96px;
  height: 96px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: repeating-conic-gradient(#e5eaea 0% 25%, #ffffff 0% 50%) 50% / 16px 16px;
}
@media (max-width: 640px) {
  .fav-fields {
    grid-template-columns: 1fr;
  }
}
</style>
