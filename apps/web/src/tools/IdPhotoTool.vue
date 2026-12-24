<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  coverCropRect,
  ID_PHOTO_SIZES,
  idPhotoPixels,
  IMAGE_LIMITS,
  type IdPhotoId,
} from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const id = ref<IdPhotoId>("inch1");
const dpi = ref("300");
const offset = ref(0);

const preset = computed(() => ID_PHOTO_SIZES.find((item) => item.id === id.value) ?? ID_PHOTO_SIZES[0]);
const pixels = computed(() => {
  try {
    return { result: idPhotoPixels(preset.value.mm[0], preset.value.mm[1], Number(dpi.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.idphoto.invalid") };
  }
});

let paintSeq = 0;

async function paint(): Promise<void> {
  const seq = ++paintSeq;
  const source = image.value;
  const size = pixels.value.result;
  if (!source || !size) return;
  const W = source.naturalWidth || source.width;
  const H = source.naturalHeight || source.height;
  const crop = coverCropRect(W, H, size.pxW, size.pxH, offset.value / 50);
  const canvas = document.createElement("canvas");
  canvas.width = size.pxW;
  canvas.height = size.pxH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, canvas.width, canvas.height);
  const next = await canvasToBlob(canvas, "image/jpeg", 0.92);
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.idphoto.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async () => {
    await paint();
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;

watch([id, dpi, offset], () => {
  if (image.value) void paint().catch(() => {});
});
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
      <p class="hy-note">{{ t("tools.idphoto.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="idphoto-size">{{ t("tools.idphoto.size") }}</label>
          <select id="idphoto-size" v-model="id" class="hy-select">
            <option v-for="item in ID_PHOTO_SIZES" :key="item.id" :value="item.id">
              {{ t(`tools.idphoto.${item.id}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="idphoto-dpi">{{ t("tools.idphoto.dpi") }}</label>
          <select id="idphoto-dpi" v-model="dpi" class="hy-select">
            <option value="300">300</option>
            <option value="350">350</option>
            <option value="600">600</option>
          </select>
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="idphoto-offset">
          {{ t("tools.idphoto.offset") }} · <span class="hy-code">{{ offset }}</span>
        </label>
        <input id="idphoto-offset" v-model.number="offset" class="hy-range" type="range" min="-50" max="50" step="1" />
      </div>
      <p v-if="error || pixels.error" class="hy-error" role="alert">{{ error || pixels.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('idphoto.jpg')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <template v-if="preview">
        <p class="hy-note">
          {{ t("tools.idphoto.pixels") }}: <span class="hy-code">{{ pixels.result?.pxW }} × {{ pixels.result?.pxH }}</span>
        </p>
        <img class="hy-preview" :src="preview" :alt="t('tools.idphoto.name')" />
      </template>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
