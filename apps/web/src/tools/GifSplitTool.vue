<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { decodeGif, formatBytes, type GifFrame } from "@haoyang/image-tools";
import { zipStore } from "@haoyang/file-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const LIMIT = 30 * 1024 * 1024;
const fileInput = ref<HTMLInputElement | null>(null);
const fileName = ref("");
const fileSize = ref(0);
const error = ref("");
const loading = ref(false);
const zipping = ref(false);

interface FrameItem {
  index: number;
  delayMs: number;
  name: string;
  blob: Blob;
  url: string;
}

interface GifInfo {
  width: number;
  height: number;
  count: number;
  durationMs: number;
  loopCount: number;
  version: string;
}

const frames = ref<FrameItem[]>([]);
const info = ref<GifInfo | null>(null);
let seq = 0;

function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`;
}

function clearFrames(): void {
  for (const item of frames.value) URL.revokeObjectURL(item.url);
  frames.value = [];
  info.value = null;
}

onBeforeUnmount(() => {
  seq += 1;
  clearFrames();
});

function pick(): void {
  fileInput.value?.click();
}

async function frameToBlob(frame: GifFrame, width: number, height: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const image = ctx.createImageData(width, height);
  image.data.set(frame.rgba);
  ctx.putImageData(image, 0, 0);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), "image/png");
  });
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  seq += 1;
  const mine = seq;
  clearFrames();
  error.value = "";
  loading.value = false;
  fileName.value = "";
  fileSize.value = 0;

  const isGif = file.type === "image/gif" || /\.gif$/i.test(file.name);
  if (!isGif) {
    error.value = t("tools.gif-split.errType");
    return;
  }
  if (file.size > LIMIT) {
    error.value = t("tools.gif-split.tooLarge");
    return;
  }
  loading.value = true;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const decoded = decodeGif(bytes);
    if (mine !== seq) return;
    const built: FrameItem[] = [];
    for (const frame of decoded.frames) {
      const blob = await frameToBlob(frame, decoded.width, decoded.height);
      if (mine !== seq) {
        for (const item of built) URL.revokeObjectURL(item.url);
        return;
      }
      built.push({
        index: frame.index,
        delayMs: frame.delayMs,
        name: `frame-${String(frame.index + 1).padStart(3, "0")}.png`,
        blob,
        url: URL.createObjectURL(blob),
      });
    }
    if (mine !== seq) {
      for (const item of built) URL.revokeObjectURL(item.url);
      return;
    }
    frames.value = built;
    info.value = {
      width: decoded.width,
      height: decoded.height,
      count: decoded.frames.length,
      durationMs: decoded.durationMs,
      loopCount: decoded.loopCount,
      version: decoded.version,
    };
    fileName.value = file.name;
    fileSize.value = file.size;
  } catch (err) {
    if (mine !== seq) return;
    const code = err instanceof Error ? err.message : "";
    error.value = code === "gif-toolarge" ? t("tools.gif-split.errLarge") : t("tools.gif-split.errDecode");
  } finally {
    if (mine === seq) loading.value = false;
  }
}

function downloadOne(item: FrameItem): void {
  triggerDownload(item.url, item.name);
}

async function downloadAll(): Promise<void> {
  if (frames.value.length === 0 || zipping.value) return;
  zipping.value = true;
  error.value = "";
  try {
    const entries = [];
    for (const item of frames.value) {
      entries.push({ name: item.name, data: new Uint8Array(await item.blob.arrayBuffer()) });
    }
    const zip = zipStore(entries);
    const url = URL.createObjectURL(new Blob([zip.buffer as ArrayBuffer], { type: "application/zip" }));
    triggerDownload(url, `${fileName.value.replace(/\.gif$/i, "") || "gif"}-frames.zip`);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {
    error.value = t("tools.gif-split.errZip");
  } finally {
    zipping.value = false;
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button
            v-if="frames.length > 0"
            id="gif-download-all"
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="zipping"
            @click="downloadAll"
          >
            {{ zipping ? t("tools.gif-split.zipping") : t("tools.gif-split.downloadAll") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gif-split.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept=".gif,image/gif" @change="onFile" />
      <div class="gif-actions">
        <button id="gif-pick" type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ fileName ? t("tools.gif-split.rechoose") : t("tools.gif-split.choose") }}
        </button>
        <span v-if="fileName" class="hy-note gif-file">{{ fileName }} · {{ formatBytes(fileSize) }}</span>
      </div>
      <p v-if="error" id="gif-error" class="hy-error" role="alert">{{ error }}</p>
      <p v-if="loading" id="gif-loading" class="hy-note">{{ t("tools.gif-split.loading") }}</p>
      <dl v-if="info" id="gif-info" class="hy-kv">
        <dt>{{ t("tools.gif-split.sizeLabel") }}</dt>
        <dd class="hy-code">{{ info.width }} × {{ info.height }}</dd>
        <dt>{{ t("tools.gif-split.framesLabel") }}</dt>
        <dd id="gif-info-count" class="hy-code">{{ info.count }}</dd>
        <dt>{{ t("tools.gif-split.durationLabel") }}</dt>
        <dd class="hy-code">{{ formatMs(info.durationMs) }}</dd>
        <dt>{{ t("tools.gif-split.loopLabel") }}</dt>
        <dd class="hy-code">
          {{ info.loopCount === 0 ? t("tools.gif-split.loopInfinite") : t("tools.gif-split.loopTimes", { n: info.loopCount }) }}
        </dd>
        <dt>{{ t("tools.gif-split.versionLabel") }}</dt>
        <dd class="hy-code">{{ info.version }}</dd>
      </dl>
      <p class="hy-note">{{ t("tools.gif-split.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.gif-split.framesTitle") }}</h2>
      </div>
      <p v-if="frames.length === 0 && !loading" id="gif-empty" class="hy-note">{{ t("tools.gif-split.empty") }}</p>
      <div v-if="frames.length > 0" id="gif-frames" class="gif-grid">
        <figure v-for="item in frames" :key="item.index" class="gif-card">
          <img :src="item.url" :alt="t('tools.gif-split.frameAlt', { n: item.index + 1 })" loading="lazy" />
          <figcaption>
            <span class="hy-code">#{{ item.index + 1 }} · {{ formatMs(item.delayMs) }}</span>
            <button type="button" class="hy-btn hy-btn--ghost gif-dl" @click="downloadOne(item)">
              {{ t("tools.gif-split.download") }}
            </button>
          </figcaption>
        </figure>
      </div>
    </section>
  </div>
</template>

<style scoped>
.gif-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0 6px;
}
.gif-file {
  word-break: break-all;
}
.gif-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 12px;
}
.gif-card {
  margin: 0;
  padding: 8px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface);
}
.gif-card img {
  display: block;
  width: 100%;
  height: 130px;
  object-fit: contain;
  border-radius: 6px;
  background-image: linear-gradient(45deg, rgba(127, 127, 127, 0.14) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(127, 127, 127, 0.14) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(127, 127, 127, 0.14) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(127, 127, 127, 0.14) 75%);
  background-size: 14px 14px;
  background-position: 0 0, 0 7px, 7px -7px, -7px 0;
}
.gif-card figcaption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 6px;
  font-size: 12px;
}
.gif-card figcaption .hy-code {
  white-space: nowrap;
}
.gif-dl {
  padding: 2px 8px;
  font-size: 12px;
}
</style>
