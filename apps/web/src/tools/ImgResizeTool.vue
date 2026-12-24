<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const PRESETS = [400, 800, 1080, 1920];

const width = ref<string | number>("800");
const height = ref<string | number>("480");
const lock = ref(true);
const info = ref("");

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.imgresize.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async (loaded) => {
    await paint(loaded, loaded.naturalWidth || loaded.width, loaded.naturalHeight || loaded.height);
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;

let paintSeq = 0;

async function paint(source: HTMLImageElement, nextW: number, nextH: number): Promise<void> {
  const seq = ++paintSeq;
  const w = Math.max(1, Math.min(8000, Math.round(nextW)));
  const h = Math.max(1, Math.min(8000, Math.round(nextH)));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  const next = await canvasToBlob(canvas, "image/jpeg", 0.92);
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
  width.value = String(w);
  height.value = String(h);
  info.value = `${source.naturalWidth || source.width}×${source.naturalHeight || source.height} → ${w}×${h}`;
}

function onWidthInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  width.value = raw;
  const source = image.value;
  const w = Number(raw);
  if (lock.value && source && w > 0) {
    height.value = String(Math.max(1, Math.round((w / source.naturalWidth) * source.naturalHeight)));
  }
}

function onHeightInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  height.value = raw;
  const source = image.value;
  const h = Number(raw);
  if (lock.value && source && h > 0) {
    width.value = String(Math.max(1, Math.round((h / source.naturalHeight) * source.naturalWidth)));
  }
}

function applySize(nextW: number, nextH: number): void {
  const source = image.value;
  if (!source) return;
  void paint(source, nextW, nextH).catch(() => {
    error.value = t("common.tool.crashed");
  });
}

function setLongest(side: number): void {
  const source = image.value;
  if (!source) return;
  const scale = side / Math.max(source.naturalWidth, source.naturalHeight);
  applySize(source.naturalWidth * scale, source.naturalHeight * scale);
}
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
      <p class="hy-note">{{ t("tools.imgresize.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="imgresize-width">{{ t("tools.imgresize.width") }}</label>
          <input
            id="imgresize-width"
            class="hy-input"
            type="number"
            min="1"
            max="8000"
            inputmode="numeric"
            :value="width"
            @input="onWidthInput"
          />
        </div>
        <div class="hy-field">
          <label for="imgresize-height">{{ t("tools.imgresize.height") }}</label>
          <input
            id="imgresize-height"
            class="hy-input"
            type="number"
            min="1"
            max="8000"
            inputmode="numeric"
            :value="height"
            @input="onHeightInput"
          />
        </div>
        <div class="hy-field hy-field--plain" style="padding-bottom: 8px">
          <label class="hy-option">
            <input v-model="lock" type="checkbox" />
            <span>{{ t("tools.imgresize.lock") }}</span>
          </label>
        </div>
      </div>
      <div class="hy-seg">
        <button v-for="side in PRESETS" :key="side" type="button" class="hy-btn" :disabled="!image" @click="setLongest(side)">
          {{ side }}px
        </button>
      </div>
      <div class="hy-seg">
        <button
          type="button"
          class="hy-btn hy-btn--primary"
          :disabled="!image"
          @click="applySize(Number(width), Number(height))"
        >
          {{ t("tools.imgresize.apply") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('resized.jpg')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <p v-if="info" class="hy-meta-line">{{ info }}</p>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgresize.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
