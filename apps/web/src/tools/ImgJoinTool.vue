<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS, isImageFile, joinLayout } from "@haoyang/image-tools";
import { canvasToBlob, loadImageFile, triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const fileInput = ref<HTMLInputElement | null>(null);
const dir = ref<"h" | "v">("h");
const error = ref("");
const preview = ref("");
const count = ref(0);

let images: HTMLImageElement[] = [];
let blob: Blob | null = null;

function pick(): void {
  fileInput.value?.click();
}

function clearPreview(): void {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = "";
  blob = null;
}

function reset(): void {
  images = [];
  count.value = 0;
  error.value = "";
  clearPreview();
}

let paintSeq = 0;

async function paint(): Promise<void> {
  const seq = ++paintSeq;
  if (images.length === 0) return;
  const sizes = images.map((image) => ({
    width: image.naturalWidth || image.width,
    height: image.naturalHeight || image.height,
  }));
  const layout = joinLayout(sizes, dir.value);
  const canvas = document.createElement("canvas");
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  layout.rects.forEach((rect, index) => {
    ctx.drawImage(images[index], rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
  });
  const next = await canvasToBlob(canvas, "image/png");
  if (seq !== paintSeq) return;
  if (preview.value) URL.revokeObjectURL(preview.value);
  blob = next;
  preview.value = URL.createObjectURL(next);
}

async function onFiles(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const files = [...(target.files ?? [])].slice(0, 4);
  target.value = "";
  if (files.length === 0) return;
  if (files.some((file) => !isImageFile(file))) {
    error.value = t("common.tool.badImage");
    return;
  }
  if (files.some((file) => file.size > IMAGE_LIMITS.convert)) {
    error.value = t("tools.imgjoin.tooLarge");
    return;
  }
  try {
    images = await Promise.all(files.map((file) => loadImageFile(file)));
    count.value = images.length;
    await paint();
    error.value = "";
  } catch {
    error.value = t("common.tool.badImage");
  }
}

function download(): void {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  triggerDownload(url, "join.png");
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

watch(dir, () => {
  if (images.length) void paint().catch(() => {});
});

onBeforeUnmount(clearPreview);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" :disabled="count === 0 && !error" @click="reset">
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.imgjoin.hint") }}</p>
      <input
        ref="fileInput"
        class="hy-hidden-input"
        type="file"
        accept="image/*"
        multiple
        tabindex="-1"
        @change="onFiles"
      />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ count > 0 ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <span v-if="count > 0" class="hy-note">{{ count }} / 4</span>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="imgjoin-dir">{{ t("tools.imgjoin.name") }}</label>
        <select id="imgjoin-dir" v-model="dir" class="hy-select">
          <option value="h">{{ t("tools.imgjoin.horizontal") }}</option>
          <option value="v">{{ t("tools.imgjoin.vertical") }}</option>
        </select>
      </div>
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
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgjoin.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
