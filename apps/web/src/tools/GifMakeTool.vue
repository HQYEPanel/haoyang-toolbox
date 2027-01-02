<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { encodeGif, formatBytes, isImageFile, type GifEncodeFrame } from "@haoyang/image-tools";
import { loadImageFile, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_FILES = 60;
const IMAGE_LIMIT = 10 * 1024 * 1024;
const SAMPLE_FRAMES = 8;

interface SourceImage {
  id: number;
  name: string;
  url: string;
  image: HTMLImageElement;
}

const fileInput = ref<HTMLInputElement | null>(null);
const sources = ref<SourceImage[]>([]);
const sampleActive = ref(false);
const widthInput = ref("320");
const delayInput = ref("200");
const loopInput = ref("0");
const colorsInput = ref("256");

const previewUrl = ref("");
const gifSize = ref(0);
const frameCount = ref(0);
const canvasSize = ref({ width: 0, height: 0 });
const error = ref("");
let seq = 0;

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function clearError(): void {
  error.value = "";
}

function revokePreview(): void {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = "";
  }
}

function clearAll(): void {
  seq += 1;
  for (const item of sources.value) URL.revokeObjectURL(item.url);
  sources.value = [];
  sampleActive.value = false;
  revokePreview();
  gifSize.value = 0;
  frameCount.value = 0;
  canvasSize.value = { width: 0, height: 0 };
  clearError();
  if (fileInput.value) fileInput.value.value = "";
}

onBeforeUnmount(() => {
  seq += 1;
  for (const item of sources.value) URL.revokeObjectURL(item.url);
  revokePreview();
});

function pick(): void {
  fileInput.value?.click();
}

function makeSampleFrames(width: number): { rgba: Uint8ClampedArray }[] {
  const height = Math.max(1, Math.round((width * 200) / 320));
  const frames: { rgba: Uint8ClampedArray }[] = [];
  for (let i = 0; i < SAMPLE_FRAMES; i += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas");
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(1, "#1d4ed8");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    const phase = i / SAMPLE_FRAMES;
    const colors = ["#f97316", "#22d3ee", "#a3e635"];
    colors.forEach((color, index) => {
      const cx = width * ((phase + index * 0.34) % 1);
      const cy = height * (0.5 + 0.28 * Math.sin((phase + index * 0.22) * Math.PI * 2));
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(5, width * 0.07), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });
    frames.push({ rgba: new Uint8ClampedArray(ctx.getImageData(0, 0, width, height).data) });
  }
  return frames;
}

function renderImageFrame(image: HTMLImageElement, width: number, height: number): Uint8ClampedArray {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  const nw = image.naturalWidth || image.width;
  const nh = image.naturalHeight || image.height;
  const scale = Math.min(width / nw, height / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
  return new Uint8ClampedArray(ctx.getImageData(0, 0, width, height).data);
}

function generate(): void {
  clearError();
  if (!sampleActive.value && sources.value.length === 0) {
    error.value = t("tools.gif-make.errors.noFrames");
    return;
  }
  const width = clampInt(widthInput.value, 64, 800, 320);
  const delay = clampInt(delayInput.value, 20, 5000, 200);
  const loop = clampInt(loopInput.value, 0, 65535, 0);
  const maxColors = clampInt(colorsInput.value, 2, 256, 256);
  let frames: GifEncodeFrame[] = [];
  let height = 1;
  try {
    if (sampleActive.value) {
      const raw = makeSampleFrames(width);
      height = Math.max(1, Math.round((width * 200) / 320));
      frames = raw.map((f) => ({ rgba: f.rgba, delayMs: delay }));
    } else {
      const first = sources.value[0]!.image;
      const fw = first.naturalWidth || first.width;
      const fh = first.naturalHeight || first.height;
      height = Math.min(1000, Math.max(1, Math.round((width * fh) / fw)));
      frames = sources.value.map((item) => ({
        rgba: renderImageFrame(item.image, width, height),
        delayMs: delay,
      }));
    }
    const bytes = encodeGif(frames, { width, height, delayMs: delay, loop, maxColors });
    revokePreview();
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: "image/gif" });
    previewUrl.value = URL.createObjectURL(blob);
    gifSize.value = blob.size;
    frameCount.value = frames.length;
    canvasSize.value = { width, height };
  } catch {
    error.value = t("tools.gif-make.errors.encode");
  }
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const files = target.files ? Array.from(target.files) : [];
  target.value = "";
  if (files.length === 0) return;
  clearAll();
  if (files.length > MAX_FILES) {
    error.value = t("tools.gif-make.errors.tooMany", { max: MAX_FILES });
    return;
  }
  for (const file of files) {
    if (!isImageFile(file)) {
      error.value = t("tools.gif-make.errors.invalid");
      return;
    }
    if (file.size > IMAGE_LIMIT) {
      error.value = t("tools.gif-make.errors.tooLarge", { size: formatBytes(IMAGE_LIMIT, 0) });
      return;
    }
  }
  const mySeq = ++seq;
  try {
    const loaded: SourceImage[] = [];
    for (const file of files) {
      const image = await loadImageFile(file);
      if (mySeq !== seq) return;
      loaded.push({ id: loaded.length, name: file.name, url: URL.createObjectURL(file), image });
    }
    sources.value = loaded;
    sampleActive.value = false;
    generate();
  } catch {
    if (mySeq !== seq) return;
    clearAll();
    error.value = t("tools.gif-make.errors.invalid");
  }
}

function useSample(): void {
  clearAll();
  sampleActive.value = true;
  generate();
}

function download(): void {
  if (!previewUrl.value) return;
  triggerDownload(previewUrl.value, "animation.gif");
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn" id="gm-upload" @click="pick">
            {{ t("tools.gif-make.choose") }}
          </button>
          <button type="button" class="hy-btn hy-btn--ghost" id="gm-sample" @click="useSample">
            {{ t("tools.gif-make.sample") }}
          </button>
          <button type="button" class="hy-btn hy-btn--ghost" id="gm-clear" :disabled="!sampleActive && sources.length === 0" @click="clearAll">
            {{ t("common.tool.actions.clear") }}
          </button>
          <input
            ref="fileInput"
            id="gm-file"
            class="gm-file"
            type="file"
            accept="image/*"
            multiple
            :aria-label="t('tools.gif-make.choose')"
            @change="onFile"
          />
        </div>
      </div>

      <p v-if="error" class="hy-error" role="alert" id="gm-error">{{ error }}</p>

      <div v-if="sources.length" class="gm-thumbs">
        <figure v-for="item in sources" :key="item.id" class="gm-thumb">
          <img :src="item.url" :alt="item.name" />
        </figure>
      </div>
      <p v-else-if="sampleActive" class="hy-note" id="gm-sample-note">{{ t("tools.gif-make.sampleNote", { count: SAMPLE_FRAMES }) }}</p>
      <p v-else-if="!error" class="hy-note" id="gm-empty">{{ t("tools.gif-make.empty") }}</p>

      <div class="gm-options">
        <div class="hy-field hy-field--plain">
          <label for="gm-width">{{ t("tools.gif-make.width") }}</label>
          <input id="gm-width" v-model="widthInput" class="hy-input" type="number" min="64" max="800" step="16" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gm-delay">{{ t("tools.gif-make.delay") }}</label>
          <input id="gm-delay" v-model="delayInput" class="hy-input" type="number" min="20" max="5000" step="20" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gm-loop">{{ t("tools.gif-make.loop") }}</label>
          <input id="gm-loop" v-model="loopInput" class="hy-input" type="number" min="0" max="65535" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gm-colors">{{ t("tools.gif-make.colors") }}</label>
          <select id="gm-colors" v-model="colorsInput" class="hy-input" :aria-label="t('tools.gif-make.colors')">
            <option value="64">64</option>
            <option value="128">128</option>
            <option value="256">256</option>
          </select>
        </div>
      </div>
      <button type="button" class="hy-btn" id="gm-generate" @click="generate">{{ t("tools.gif-make.generate") }}</button>
      <p class="hy-note">{{ t("tools.gif-make.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <span v-if="frameCount" class="gm-meta" id="gm-count">{{ t("tools.gif-make.frameCount", { count: frameCount }) }}</span>
          <span v-if="gifSize" class="gm-meta" id="gm-size">{{ formatBytes(gifSize) }}</span>
          <button type="button" class="hy-btn" id="gm-download" :disabled="!previewUrl" @click="download">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <div v-if="previewUrl" class="gm-stage">
        <img id="gm-preview" class="gm-preview" :src="previewUrl" :alt="t('tools.gif-make.previewAlt')" />
        <p class="hy-note" id="gm-dimensions">{{ t("tools.gif-make.dimensions", { width: canvasSize.width, height: canvasSize.height }) }}</p>
      </div>
      <p v-else class="hy-note" id="gm-no-preview">{{ t("tools.gif-make.noPreview") }}</p>
    </section>
  </div>
</template>

<style scoped>
.gm-file {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  border: 0;
}
.gm-thumbs {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 8px;
  margin-bottom: 14px;
}
.gm-thumb {
  margin: 0;
  aspect-ratio: 1;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  overflow: hidden;
  background: var(--hy-surface-2);
}
.gm-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.gm-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px 16px;
  margin: 14px 0;
}
.gm-meta {
  font-size: 0.82rem;
  color: var(--hy-muted);
  white-space: nowrap;
}
.gm-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background: var(--hy-surface-2);
}
.gm-preview {
  max-width: 100%;
  max-height: 360px;
  border-radius: 8px;
  border: 1px solid var(--hy-border);
  background: #fff;
}
</style>
