<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { replaceBackground } from "@haoyang/image-tools";
import { loadImageFile, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const LIMIT = 8 * 1024 * 1024;
const PRESETS = [
  { hex: "#ffffff", key: "white" },
  { hex: "#2b5bd7", key: "blue" },
  { hex: "#d32f2f", key: "red" },
] as const;

const fileInput = ref<HTMLInputElement | null>(null);
const color = ref("#2b5bd7");
const preview = ref("");
const error = ref("");

let original: ImageData | null = null;

function applyColor(): void {
  if (!original) return;
  const copy = new Uint8ClampedArray(original.data);
  try {
    replaceBackground(copy, original.width, original.height, color.value);
  } catch {
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = original.width;
  canvas.height = original.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.putImageData(new ImageData(copy, original.width, original.height), 0, 0);
  preview.value = canvas.toDataURL("image/png");
}

watch(color, applyColor);

function choose(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > LIMIT) {
    error.value = t("tools.idbg.tooLarge");
    return;
  }
  try {
    const image = await loadImageFile(file);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(image, 0, 0);
    original = ctx.getImageData(0, 0, canvas.width, canvas.height);
    error.value = "";
    applyColor();
  } catch {
    error.value = t("common.tool.error", { message: t("tools.idbg.name") });
  }
}

function usePreset(hex: string): void {
  color.value = hex;
}

function pickColor(event: Event): void {
  color.value = (event.target as HTMLInputElement).value;
}

function clear(): void {
  original = null;
  preview.value = "";
  error.value = "";
}

function download(): void {
  if (preview.value) triggerDownload(preview.value, "idbg.png");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.idbg.hint") }}</p>
      <div class="idbg-row">
        <input
          ref="fileInput"
          id="idbg-input"
          class="idbg-native"
          type="file"
          accept="image/*"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--primary" @click="choose">{{ t("common.tool.actions.choose") }}</button>
        <button
          v-for="preset in PRESETS"
          :key="preset.hex"
          type="button"
          class="hy-btn idbg-preset"
          :class="{ 'hy-btn--active': color === preset.hex }"
          :data-color="preset.hex"
          @click="usePreset(preset.hex)"
        >
          {{ t(`tools.idbg.${preset.key}`) }}
        </button>
        <input
          id="idbg-color"
          class="idbg-swatch"
          type="color"
          :value="color"
          :aria-label="t('tools.idbg.name')"
          @input="pickColor"
        />
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="!preview" @click="clear">
          {{ t("common.tool.actions.clear") }}
        </button>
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
      <div class="idbg-preview">
        <img v-if="preview" id="idbg-preview" :src="preview" alt="" />
        <p v-else class="hy-note">—</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.idbg-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.idbg-native {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}
.idbg-swatch {
  width: 42px;
  height: 36px;
  padding: 0;
  border: 1px solid var(--hy-border);
  border-radius: 8px;
  background: none;
  cursor: pointer;
}
.idbg-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  padding: 10px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.idbg-preview img {
  max-width: 100%;
  max-height: 320px;
  border-radius: 6px;
}
</style>
