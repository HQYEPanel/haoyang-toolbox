<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import {
  extractPalette,
  formatBytes,
  isImageFile,
  pickPixel,
  rgbToHexString,
  type PaletteColor,
} from "@haoyang/image-tools";
import { parseHexColor, rgbToHsl } from "@haoyang/file-tools";
import { loadImageFile } from "./imageRuntime";

const { t } = useI18n();

const IMAGE_LIMIT = 10 * 1024 * 1024;
const MAX_EDGE = 520;

interface PickedColor {
  hex: string;
  r: number;
  g: number;
  b: number;
}

const fileInput = ref<HTMLInputElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const hasImage = ref(false);
const error = ref("");
const palette = ref<PaletteColor[]>([]);
const current = ref<PickedColor | null>(null);
const info = ref("");
const hint = ref<"none" | "click" | "transparent">("none");

let pixels: Uint8ClampedArray | null = null;
let canvasWidth = 0;
let canvasHeight = 0;

const currentText = computed(() => {
  const c = current.value;
  if (!c) return null;
  const rgb = parseHexColor(c.hex);
  if (!rgb) return null;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  return {
    hex: rgb.hex,
    rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    hsl: `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s * 100)}%, ${Math.round(hsl.l * 100)}%)`,
  };
});

const paletteCopyText = computed(() => palette.value.map((c) => c.hex).join(", "));

function resetState(): void {
  hasImage.value = false;
  error.value = "";
  palette.value = [];
  current.value = null;
  info.value = "";
  pixels = null;
  hint.value = "none";
  canvasWidth = 0;
  canvasHeight = 0;
}

function drawAndAnalyze(draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void, width: number, height: number): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  pixels = imageData.data;
  canvasWidth = width;
  canvasHeight = height;
  hasImage.value = true;
  const total = width * height;
  const step = Math.max(1, Math.floor(total / 60000));
  palette.value = extractPalette(pixels, { maxColors: 8, step });
  const first = palette.value[0];
  current.value = first ? { hex: first.hex, r: first.r, g: first.g, b: first.b } : null;
  hint.value = palette.value.length ? "click" : "none";
}

function drawSample(): void {
  resetState();
  try {
    drawAndAnalyze(
      (ctx, w, h) => {
        const halfW = Math.floor(w / 2);
        const halfH = Math.floor(h / 2);
        const colors = ["#d94f4f", "#4a90d9", "#3fb27f", "#e8b84b"];
        const rects: [number, number, number, number][] = [
          [0, 0, halfW, halfH],
          [halfW, 0, w - halfW, halfH],
          [0, halfH, halfW, h - halfH],
          [halfW, halfH, w - halfW, h - halfH],
        ];
        rects.forEach(([x, y, rw, rh], index) => {
          ctx.fillStyle = colors[index]!;
          ctx.fillRect(x, y, rw, rh);
        });
      },
      400,
      240
    );
    info.value = t("tools.image-palette.sampleInfo");
  } catch {
    error.value = t("tools.image-palette.errors.failed");
  }
}

function pick(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  resetState();
  if (!isImageFile(file)) {
    error.value = t("tools.image-palette.errors.invalid");
    return;
  }
  if (file.size > IMAGE_LIMIT) {
    error.value = t("tools.image-palette.errors.tooLarge");
    return;
  }
  try {
    const image = await loadImageFile(file);
    const naturalW = image.naturalWidth || image.width;
    const naturalH = image.naturalHeight || image.height;
    if (!naturalW || !naturalH) throw new Error("empty");
    const scale = Math.min(1, MAX_EDGE / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));
    drawAndAnalyze((ctx) => ctx.drawImage(image, 0, 0, width, height), width, height);
    info.value = t("tools.image-palette.fileInfo", {
      name: file.name,
      width: naturalW,
      height: naturalH,
      size: formatBytes(file.size),
    });
  } catch {
    resetState();
    error.value = t("tools.image-palette.errors.failed");
  }
}

function pickAt(event: MouseEvent): void {
  const canvas = canvasRef.value;
  if (!canvas || !pixels) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = Math.min(canvasWidth - 1, Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * canvasWidth)));
  const y = Math.min(canvasHeight - 1, Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * canvasHeight)));
  const pixel = pickPixel(pixels, canvasWidth, canvasHeight, x, y);
  if (!pixel) return;
  if (pixel.a < 8) {
    hint.value = "transparent";
    return;
  }
  current.value = { hex: rgbToHexString(pixel.r, pixel.g, pixel.b), r: pixel.r, g: pixel.g, b: pixel.b };
  hint.value = "click";
}

function selectPalette(color: PaletteColor): void {
  current.value = { hex: color.hex, r: color.r, g: color.g, b: color.b };
}

function clear(): void {
  resetState();
  if (fileInput.value) fileInput.value.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn" id="ip-upload" @click="pick">
            {{ t("common.tool.actions.choose") }}
          </button>
          <button type="button" class="hy-btn hy-btn--ghost" id="ip-sample" @click="drawSample">
            {{ t("tools.image-palette.sample") }}
          </button>
          <button type="button" class="hy-btn hy-btn--ghost" id="ip-clear" :disabled="!hasImage" @click="clear">
            {{ t("common.tool.actions.clear") }}
          </button>
          <input
            ref="fileInput"
            id="ip-file"
            class="ip-file"
            type="file"
            accept="image/*"
            :aria-label="t('common.tool.actions.choose')"
            @change="onFile"
          />
        </div>
      </div>
      <p v-if="error" class="hy-error" role="alert" id="ip-error">{{ error }}</p>
      <div v-if="!hasImage && !error" class="ip-empty" id="ip-empty">
        <p>{{ t("tools.image-palette.empty") }}</p>
      </div>
      <div v-show="hasImage" class="ip-stage" :class="{ 'is-hidden': !hasImage }">
        <canvas ref="canvasRef" id="ip-canvas" class="ip-canvas" @click="pickAt"></canvas>
      </div>
      <p v-if="hasImage" class="hy-note" id="ip-hint">
        {{ hint === "transparent" ? t("tools.image-palette.transparent") : t("tools.image-palette.clickHint") }}
      </p>
      <p v-if="info" class="hy-note" id="ip-info">{{ info }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.image-palette.picked") }}</h2>
        <CopyButton
          :text="currentText?.hex ?? ''"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <template v-if="currentText">
        <div class="ip-picked">
          <span class="ip-picked__chip" id="ip-picked-chip" :style="{ background: currentText.hex }"></span>
          <div class="ip-picked__meta">
            <div class="ip-picked__hex hy-code" id="ip-picked-hex">{{ currentText.hex }}</div>
            <div class="ip-picked__line hy-code" id="ip-picked-rgb">{{ currentText.rgb }}</div>
            <div class="ip-picked__line hy-code" id="ip-picked-hsl">{{ currentText.hsl }}</div>
          </div>
        </div>
      </template>
      <p v-else class="hy-note">{{ t("tools.image-palette.noColor") }}</p>

      <div class="hy-panel__head ip-palette-head">
        <h2>{{ t("tools.image-palette.paletteTitle") }}</h2>
        <CopyButton
          :text="paletteCopyText"
          :label="t('tools.image-palette.copyAll')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <div v-if="palette.length" id="ip-palette" class="ip-palette">
        <button
          v-for="(color, index) in palette"
          :id="`ip-swatch-${index}`"
          :key="color.hex + index"
          type="button"
          class="ip-swatch"
          :class="{ 'is-active': current?.hex === color.hex }"
          :data-hex="color.hex"
          :title="`${color.hex} ${(color.ratio * 100).toFixed(1)}%`"
          @click="selectPalette(color)"
        >
          <span class="ip-swatch__chip" :style="{ background: color.hex }"></span>
          <span class="ip-swatch__hex">{{ color.hex }}</span>
          <span class="ip-swatch__ratio">{{ (color.ratio * 100).toFixed(1) }}%</span>
        </button>
      </div>
      <p v-else class="hy-note" id="ip-palette-empty">{{ t("tools.image-palette.noPalette") }}</p>
    </section>
  </div>
</template>

<style scoped>
.ip-file {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  border: 0;
}
.ip-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  padding: 24px;
  border: 1px dashed var(--hy-border);
  border-radius: 14px;
  color: var(--hy-muted);
  text-align: center;
}
.ip-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  border: 1px solid var(--hy-border);
  border-radius: 14px;
  background-image: linear-gradient(45deg, rgba(127, 127, 127, 0.08) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(127, 127, 127, 0.08) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(127, 127, 127, 0.08) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(127, 127, 127, 0.08) 75%);
  background-size: 18px 18px;
  background-position: 0 0, 0 9px, 9px -9px, -9px 0;
}
.ip-canvas {
  display: block;
  max-width: 100%;
  max-height: 380px;
  border-radius: 8px;
  cursor: crosshair;
}
.ip-picked {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}
.ip-picked__chip {
  width: 74px;
  height: 74px;
  border-radius: 14px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  flex: none;
}
.ip-picked__hex {
  font-size: 1.2rem;
  font-weight: 700;
}
.ip-picked__line {
  margin-top: 4px;
  font-size: 0.86rem;
  color: var(--hy-muted);
}
.ip-palette-head {
  margin-top: 18px;
}
.ip-palette {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 10px;
}
.ip-swatch {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface);
  color: var(--hy-text);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease;
}
.ip-swatch:hover {
  border-color: var(--hy-accent);
  transform: translateY(-1px);
}
.ip-swatch.is-active {
  border-color: var(--hy-accent);
  box-shadow: 0 0 0 2px var(--hy-accent-soft);
}
.ip-swatch__chip {
  display: block;
  height: 46px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.ip-swatch__hex {
  font-family: var(--hy-mono);
  font-size: 0.78rem;
}
.ip-swatch__ratio {
  font-size: 0.72rem;
  color: var(--hy-muted);
}
</style>
