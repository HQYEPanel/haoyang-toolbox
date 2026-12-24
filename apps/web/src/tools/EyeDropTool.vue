<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { parseHexColor, rgbToHsl } from "@haoyang/file-tools";
import { loadImageFile } from "./imageRuntime";

const { t } = useI18n();

const IMAGE_LIMIT = 8 * 1024 * 1024;
const MAX_W = 560;

const hex = ref("#16baaa");
const error = ref("");
const preview = ref("");
const canvasRef = ref<HTMLCanvasElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);

const parsed = computed<{ hex: string; rgb: string; hsl: string } | null>(() => {
  const rgb = parseHexColor(hex.value);
  if (!rgb) return null;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  return {
    hex: rgb.hex,
    rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    hsl: `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`,
  };
});

const displayError = computed(() => error.value || (parsed.value ? "" : t("tools.eyedrop.invalid")));

watch(hex, () => {
  if (parsed.value) error.value = "";
});

function choose(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > IMAGE_LIMIT) {
    error.value = t("tools.eyedrop.tooLarge");
    return;
  }
  try {
    const image = await loadImageFile(file);
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = URL.createObjectURL(file);
    const canvas = canvasRef.value;
    if (!canvas) return;
    const scale = Math.min(1, MAX_W / image.width);
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    error.value = "";
  } catch {
    error.value = t("common.tool.badImage");
  }
}

function onPickClick(event: MouseEvent): void {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx || !canvas.width) return;
  const rect = canvas.getBoundingClientRect();
  const x = Math.min(canvas.width - 1, Math.max(0, Math.floor((event.clientX - rect.left) * (canvas.width / rect.width))));
  const y = Math.min(canvas.height - 1, Math.max(0, Math.floor((event.clientY - rect.top) * (canvas.height / rect.height))));
  const pix = ctx.getImageData(x, y, 1, 1).data;
  hex.value = `#${[pix[0] ?? 0, pix[1] ?? 0, pix[2] ?? 0].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  error.value = "";
}

onBeforeUnmount(() => {
  if (preview.value) URL.revokeObjectURL(preview.value);
});

async function pickScreen(): Promise<void> {
  const Ctor = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
  if (!Ctor) {
    error.value = t("tools.eyedrop.unsupported");
    return;
  }
  try {
    const result = await new Ctor().open();
    hex.value = result.sRGBHex;
    error.value = "";
  } catch {
    /* cancelled */
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.eyedrop.hint") }}</p>
      <div class="eyedrop-actions">
        <button id="eyedrop-pick" type="button" class="hy-btn hy-btn--primary" @click="pickScreen">
          {{ t("tools.eyedrop.pick") }}
        </button>
        <input
          ref="fileInput"
          id="eyedrop-file"
          class="eyedrop-native"
          type="file"
          accept="image/*"
          tabindex="-1"
          aria-hidden="true"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--ghost" @click="choose">
          {{ t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="eyedrop-hex">{{ t("tools.eyedrop.hex") }}</label>
        <input
          id="eyedrop-hex"
          v-model="hex"
          class="hy-input hy-code"
          type="text"
          spellcheck="false"
          autocomplete="off"
        />
      </div>
      <p v-if="displayError" class="hy-error" role="alert">{{ displayError }}</p>
      <div class="eyedrop-stage">
        <canvas id="eyedrop-canvas" ref="canvasRef" class="eyedrop-canvas" @click="onPickClick"></canvas>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed?.hex ?? hex"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <div v-if="parsed" class="eyedrop-result">
        <div class="eyedrop-swatch" :style="{ background: parsed.hex }"></div>
        <dl class="hy-kv">
          <dt>{{ t("tools.eyedrop.hex") }}</dt>
          <dd class="hy-code">{{ parsed.hex }}</dd>
          <dt>{{ t("tools.eyedrop.rgb") }}</dt>
          <dd class="hy-code">{{ parsed.rgb }}</dd>
          <dt>{{ t("tools.eyedrop.hsl") }}</dt>
          <dd class="hy-code">{{ parsed.hsl }}</dd>
        </dl>
      </div>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>

<style scoped>
.eyedrop-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.eyedrop-native {
  display: none;
}
.eyedrop-stage {
  margin-top: 12px;
  overflow: auto;
}
.eyedrop-canvas {
  display: block;
  max-width: 100%;
  height: auto;
  min-height: 120px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
  background: var(--hy-surface-2);
  cursor: crosshair;
}
.eyedrop-result {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}
.eyedrop-swatch {
  flex: none;
  width: 64px;
  height: 64px;
  border: 1px solid var(--hy-border);
  border-radius: var(--hy-radius-sm);
}
.eyedrop-result .hy-kv {
  flex: 1;
}
</style>
