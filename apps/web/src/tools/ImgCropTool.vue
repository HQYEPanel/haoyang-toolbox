<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { canvasToBlob } from "./imageRuntime";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

const ASPECT_RATIO: Record<string, number> = {
  free: 0,
  "1:1": 1,
  "4:3": 4 / 3,
  "3:4": 3 / 4,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
};

const aspect = ref("free");
const circle = ref(false);
const x = ref<string | number>("0");
const y = ref<string | number>("0");
const w = ref<string | number>("0");
const h = ref<string | number>("0");
const sourceSize = ref("");

const { fileInput, image, preview, error, pick, onFile, download, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.imgcrop.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async (loaded) => {
    aspect.value = "free";
    circle.value = false;
    const W = loaded.naturalWidth || loaded.width;
    const H = loaded.naturalHeight || loaded.height;
    sourceSize.value = `${W} × ${H}`;
    x.value = "0";
    y.value = "0";
    w.value = String(W);
    h.value = String(H);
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
  const W = source.naturalWidth || source.width;
  const H = source.naturalHeight || source.height;
  const cx = Math.min(Math.max(0, Math.round(Number(x.value) || 0)), W - 1);
  const cy = Math.min(Math.max(0, Math.round(Number(y.value) || 0)), H - 1);
  const cw = Math.min(W - cx, Math.max(1, Math.round(Number(w.value) || 1)));
  const ch = Math.min(H - cy, Math.max(1, Math.round(Number(h.value) || 1)));
  x.value = String(cx);
  y.value = String(cy);
  w.value = String(cw);
  h.value = String(ch);
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (circle.value) {
    ctx.beginPath();
    ctx.arc(cw / 2, ch / 2, Math.min(cw, ch) / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }
  ctx.drawImage(source, cx, cy, cw, ch, 0, 0, cw, ch);
  const next = await canvasToBlob(canvas, "image/png");
  if (seq !== paintSeq || !image.value) return;
  showBlob(next);
}

watch(aspect, (value) => {
  const ratio = ASPECT_RATIO[value] ?? 0;
  const source = image.value;
  if (!source || !ratio) return;
  const W = source.naturalWidth || source.width;
  const H = source.naturalHeight || source.height;
  let cw = W;
  let ch = Math.round(W / ratio);
  if (ch > H) {
    ch = H;
    cw = Math.round(H * ratio);
  }
  cw = Math.max(1, cw);
  ch = Math.max(1, ch);
  x.value = String(Math.floor((W - cw) / 2));
  y.value = String(Math.floor((H - ch) / 2));
  w.value = String(cw);
  h.value = String(ch);
  void paint().catch(() => {});
});

watch(circle, () => {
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
      <p class="hy-note">{{ t("tools.imgcrop.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
        <span v-if="sourceSize" class="hy-note">{{ sourceSize }}</span>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="imgcrop-aspect">{{ t("tools.imgcrop.aspect") }}</label>
        <select id="imgcrop-aspect" v-model="aspect" class="hy-select">
          <option value="free">{{ t("tools.imgcrop.free") }}</option>
          <option value="1:1">1:1</option>
          <option value="4:3">4:3</option>
          <option value="3:4">3:4</option>
          <option value="16:9">16:9</option>
          <option value="9:16">9:16</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div class="hy-field">
          <label for="imgcrop-x">{{ t("tools.imgcrop.x") }}</label>
          <input id="imgcrop-x" v-model="x" class="hy-input" type="number" min="0" inputmode="numeric" />
        </div>
        <div class="hy-field">
          <label for="imgcrop-y">{{ t("tools.imgcrop.y") }}</label>
          <input id="imgcrop-y" v-model="y" class="hy-input" type="number" min="0" inputmode="numeric" />
        </div>
        <div class="hy-field">
          <label for="imgcrop-w">{{ t("tools.imgcrop.width") }}</label>
          <input id="imgcrop-w" v-model="w" class="hy-input" type="number" min="1" inputmode="numeric" />
        </div>
        <div class="hy-field">
          <label for="imgcrop-h">{{ t("tools.imgcrop.height") }}</label>
          <input id="imgcrop-h" v-model="h" class="hy-input" type="number" min="1" inputmode="numeric" />
        </div>
      </div>
      <label class="hy-option">
        <input v-model="circle" type="checkbox" />
        <span>{{ t("tools.imgcrop.circle") }}</span>
      </label>
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" :disabled="!image" @click="paint">
          {{ t("tools.imgcrop.apply") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--primary" :disabled="!preview" @click="download('crop.png')">
            {{ t("common.tool.actions.download") }}
          </button>
        </div>
      </div>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.imgcrop.name')" />
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
