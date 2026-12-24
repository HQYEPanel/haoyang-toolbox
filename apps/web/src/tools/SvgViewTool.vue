<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "vue-i18n";
import { parseSvgSize, svgExportSize, type SvgSize } from "@haoyang/image-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const LIMIT = 2 * 1024 * 1024;
const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160" width="240" height="160">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#16baaa"/>
      <stop offset="1" stop-color="#0f766e"/>
    </linearGradient>
  </defs>
  <rect width="240" height="160" rx="18" fill="url(#bg)"/>
  <circle cx="72" cy="80" r="38" fill="#ffffff" fill-opacity="0.9"/>
  <path d="M130 108 L158 52 L186 108 Z" fill="#fde68a"/>
</svg>`;

const fileInput = ref<HTMLInputElement | null>(null);
const code = ref(SAMPLE);
const scale = ref("2");
const error = ref("");
const renderError = ref("");
const exporting = ref(false);
let exportSeq = 0;

const size = computed<SvgSize | null>(() => {
  if (!code.value.trim() || code.value.length > LIMIT) return null;
  try {
    return parseSvgSize(code.value);
  } catch {
    return null;
  }
});

const exportInfo = computed<{ width: number; height: number } | null>(() => {
  if (!size.value) return null;
  try {
    return svgExportSize(size.value, Number(scale.value));
  } catch {
    return null;
  }
});

const previewUrl = computed(() =>
  code.value.trim() && code.value.length <= LIMIT
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(code.value)}`
    : "",
);

const sizeText = computed(() => {
  if (!size.value) return "—";
  return `${size.value.width} × ${size.value.height}${size.value.usedViewBox ? ` (${t("tools.svg-view.fromViewBox")})` : ""}`;
});

function pick(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  error.value = "";
  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
  if (!isSvg) {
    error.value = t("tools.svg-view.errType");
    return;
  }
  if (file.size > LIMIT) {
    error.value = t("tools.svg-view.errLarge");
    return;
  }
  code.value = await file.text();
  renderError.value = "";
}

function loadSample(): void {
  code.value = SAMPLE;
  renderError.value = "";
  error.value = "";
}

function clearCode(): void {
  code.value = "";
  renderError.value = "";
  error.value = "";
}

function onPreviewError(): void {
  renderError.value = t("tools.svg-view.errRender");
}

function onPreviewLoad(): void {
  renderError.value = "";
}

async function exportPng(): Promise<void> {
  const dims = exportInfo.value;
  if (!dims || exporting.value) return;
  const mine = ++exportSeq;
  exporting.value = true;
  error.value = "";
  renderError.value = "";
  const svgUrl = URL.createObjectURL(new Blob([code.value], { type: "image/svg+xml;charset=utf-8" }));
  const image = new Image();
  const finish = (): void => {
    if (mine === exportSeq) exporting.value = false;
  };
  image.onload = () => {
    URL.revokeObjectURL(svgUrl);
    if (mine !== exportSeq) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = dims.width;
      canvas.height = dims.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(image, 0, 0, dims.width, dims.height);
      canvas.toBlob((blob) => {
        finish();
        if (!blob || mine !== exportSeq) return;
        const outUrl = URL.createObjectURL(blob);
        triggerDownload(outUrl, "svg-preview.png");
        window.setTimeout(() => URL.revokeObjectURL(outUrl), 2000);
      }, "image/png");
    } catch {
      finish();
      renderError.value = t("tools.svg-view.errRender");
    }
  };
  image.onerror = () => {
    URL.revokeObjectURL(svgUrl);
    finish();
    if (mine === exportSeq) renderError.value = t("tools.svg-view.errRender");
  };
  image.src = svgUrl;
}

onBeforeUnmount(() => {
  exportSeq += 1;
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="pick">{{ t("tools.svg-view.upload") }}</button>
          <button id="svg-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button type="button" class="hy-btn hy-btn--ghost" @click="clearCode">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept=".svg,image/svg+xml" @change="onFile" />
      <p class="hy-note">{{ t("tools.svg-view.hint") }}</p>
      <textarea
        id="svg-code"
        v-model="code"
        class="hy-textarea hy-result--mono"
        rows="14"
        spellcheck="false"
        :placeholder="t('tools.svg-view.codePlaceholder')"
      />
      <p v-if="error" id="svg-error" class="hy-error" role="alert">{{ error }}</p>
      <p class="hy-note">{{ t("tools.svg-view.limit") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.svg-view.previewTitle") }}</h2>
      </div>
      <p v-if="!previewUrl" id="svg-empty" class="hy-note">{{ t("tools.svg-view.empty") }}</p>
      <template v-else>
        <div class="svg-stage">
          <img id="svg-preview" :src="previewUrl" :alt="t('tools.svg-view.previewAlt')" @load="onPreviewLoad" @error="onPreviewError" />
        </div>
        <p v-if="renderError" id="svg-render-error" class="hy-error" role="alert">{{ renderError }}</p>
        <dl class="hy-kv">
          <dt>{{ t("tools.svg-view.sizeLabel") }}</dt>
          <dd id="svg-size" class="hy-code">{{ sizeText }}</dd>
        </dl>
        <div class="svg-export">
          <div class="hy-field hy-field--plain">
            <label for="svg-scale">{{ t("tools.svg-view.scaleLabel") }}</label>
            <select id="svg-scale" v-model="scale" class="hy-select">
              <option value="1">1×</option>
              <option value="2">2×</option>
              <option value="3">3×</option>
            </select>
          </div>
          <button
            id="svg-export"
            type="button"
            class="hy-btn hy-btn--primary"
            :disabled="!exportInfo || exporting"
            @click="exportPng"
          >
            {{ exporting ? t("tools.svg-view.exporting") : t("tools.svg-view.export") }}
          </button>
        </div>
        <p id="svg-export-size" class="hy-note hy-code">
          {{ exportInfo ? `${exportInfo.width} × ${exportInfo.height} px` : t("tools.svg-view.sizeLimit") }}
        </p>
      </template>
      <p class="hy-note">{{ t("tools.svg-view.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.svg-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  padding: 14px;
  border: 1px solid var(--hy-border);
  border-radius: 12px;
  background-image: linear-gradient(45deg, rgba(127, 127, 127, 0.12) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(127, 127, 127, 0.12) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(127, 127, 127, 0.12) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(127, 127, 127, 0.12) 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  overflow: auto;
}
.svg-stage img {
  display: block;
  max-width: 100%;
  max-height: 360px;
  height: auto;
}
.svg-export {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}
</style>
