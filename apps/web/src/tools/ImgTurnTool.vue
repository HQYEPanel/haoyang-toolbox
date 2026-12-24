<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const angle = ref(0);
const flipH = ref(false);
const flipV = ref(false);
const gray = ref(false);

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.convert,
  tooLarge: () => t("tools.imgturn.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async () => {
    angle.value = 0;
    flipH.value = false;
    flipV.value = false;
    gray.value = false;
    await paint();
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;

let paintSeq = 0;

async function paint(): Promise<void> {
  const seq = ++paintSeq;
  const source = image.value;
  if (!source) return;
  const swap = angle.value % 180 !== 0;
  const width = swap ? source.naturalHeight : source.naturalWidth;
  const height = swap ? source.naturalWidth : source.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = width || 1;
  canvas.height = height || 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((angle.value * Math.PI) / 180);
  ctx.scale(flipH.value ? -1 : 1, flipV.value ? -1 : 1);
  ctx.drawImage(source, -source.naturalWidth / 2, -source.naturalHeight / 2);
  if (gray.value) {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < data.data.length; i += 4) {
      const y = 0.2126 * data.data[i] + 0.7152 * data.data[i + 1] + 0.0722 * data.data[i + 2];
      data.data[i] = y;
      data.data[i + 1] = y;
      data.data[i + 2] = y;
    }
    ctx.putImageData(data, 0, 0);
  }
  const next = await canvasToBlob(canvas, "image/png");
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

function rotate(delta: number): void {
  angle.value = (angle.value + delta + 360) % 360;
  void paint().catch(() => {});
}

function toggleFlag(flag: "flipH" | "flipV" | "gray"): void {
  if (flag === "flipH") flipH.value = !flipH.value;
  else if (flag === "flipV") flipV.value = !flipV.value;
  else gray.value = !gray.value;
  void paint().catch(() => {});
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
      <p class="hy-note">{{ t("tools.imgturn.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :disabled="!image" @click="rotate(-90)">
          {{ t("tools.imgturn.left") }}
        </button>
        <button type="button" class="hy-btn" :disabled="!image" @click="rotate(90)">
          {{ t("tools.imgturn.right") }}
        </button>
        <button type="button" class="hy-btn" :disabled="!image" :class="{ 'hy-btn--active': flipH }" @click="toggleFlag('flipH')">
          {{ t("tools.imgturn.flipH") }}
        </button>
        <button type="button" class="hy-btn" :disabled="!image" :class="{ 'hy-btn--active': flipV }" @click="toggleFlag('flipV')">
          {{ t("tools.imgturn.flipV") }}
        </button>
        <button type="button" class="hy-btn" :disabled="!image" :class="{ 'hy-btn--active': gray }" @click="toggleFlag('gray')">
          {{ t("tools.imgturn.gray") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('turn.png')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgturn.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
