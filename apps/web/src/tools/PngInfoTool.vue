<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  buildPngWithText,
  formatBytes,
  parsePng,
  parseTextEntryLines,
  pngDpi,
  type PngInfo,
} from "@haoyang/image-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const LIMIT = 20 * 1024 * 1024;
const fileInput = ref<HTMLInputElement | null>(null);
const fileName = ref("");
const fileSize = ref(0);
const info = ref<PngInfo | null>(null);
const source = ref<Uint8Array | null>(null);
const error = ref("");
const textInput = ref("");

const dpi = computed(() => (info.value ? pngDpi(info.value) : null));
const dpiText = computed(() => {
  const value = dpi.value;
  return value ? `${value.x} × ${value.y} DPI` : "—";
});
const chunkSummary = computed(() =>
  (info.value?.chunkCounts ?? []).map((item) => `${item.type} × ${item.count}`).join(" · "),
);

function pick(): void {
  fileInput.value?.click();
}

async function onFile(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  target.value = "";
  if (!file) return;
  error.value = "";
  info.value = null;
  source.value = null;
  fileName.value = "";
  fileSize.value = 0;
  const isPng = file.type === "image/png" || /\.png$/i.test(file.name);
  if (!isPng) {
    error.value = t("tools.png-info.errType");
    return;
  }
  if (file.size > LIMIT) {
    error.value = t("tools.png-info.tooLarge");
    return;
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = parsePng(bytes);
    source.value = bytes;
    info.value = parsed;
    fileName.value = file.name;
    fileSize.value = file.size;
    textInput.value = parsed.texts.map((item) => `${item.keyword}=${item.text}`).join("\n");
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    error.value = code === "signature" ? t("tools.png-info.errSignature") : t("tools.png-info.errBroken");
  }
}

function exportPng(): void {
  const bytes = source.value;
  if (!bytes) return;
  error.value = "";
  try {
    const out = buildPngWithText(bytes, parseTextEntryLines(textInput.value));
    const blob = new Blob([out.buffer as ArrayBuffer], { type: "image/png" });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${fileName.value.replace(/\.png$/i, "")}-text.png`);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    error.value = code === "keyword" ? t("tools.png-info.errKeyword") : t("tools.png-info.errBroken");
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.png-info.hint") }}</p>
      <input
        ref="fileInput"
        class="hy-hidden-input"
        type="file"
        accept=".png,image/png"
        @change="onFile"
      />
      <div class="png-actions">
        <button id="png-pick" type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ fileName ? t("tools.png-info.rechoose") : t("tools.png-info.choose") }}
        </button>
        <span v-if="fileName" class="hy-note png-file">{{ fileName }} · {{ formatBytes(fileSize) }}</span>
      </div>
      <p v-if="error" id="png-error" class="hy-error" role="alert">{{ error }}</p>
      <p class="hy-note">{{ t("tools.png-info.limit") }}</p>
      <template v-if="info">
        <h3 class="png-sub">{{ t("tools.png-info.infoTitle") }}</h3>
        <dl id="png-info" class="hy-kv">
          <dt>{{ t("tools.png-info.sizeLabel") }}</dt>
          <dd class="hy-code">{{ info.width }} × {{ info.height }}</dd>
          <dt>{{ t("tools.png-info.bitDepthLabel") }}</dt>
          <dd class="hy-code">{{ info.bitDepth }} bit</dd>
          <dt>{{ t("tools.png-info.colorTypeLabel") }}</dt>
          <dd class="hy-code">{{ info.colorTypeName }} ({{ info.colorType }})</dd>
          <dt>{{ t("tools.png-info.interlaceLabel") }}</dt>
          <dd>{{ info.interlace ? t("tools.png-info.yes") : t("tools.png-info.no") }}</dd>
          <dt>{{ t("tools.png-info.dpiLabel") }}</dt>
          <dd class="hy-code">{{ dpiText }}</dd>
          <dt>{{ t("tools.png-info.gammaLabel") }}</dt>
          <dd class="hy-code">{{ info.gamma === null ? "—" : info.gamma.toFixed(5) }}</dd>
          <dt>{{ t("tools.png-info.modifiedLabel") }}</dt>
          <dd class="hy-code">{{ info.lastModified ?? "—" }}</dd>
          <dt>{{ t("tools.png-info.animatedLabel") }}</dt>
          <dd>{{ info.animated ? t("tools.png-info.yes") : t("tools.png-info.no") }}</dd>
          <dt>{{ t("tools.png-info.paletteLabel") }}</dt>
          <dd class="hy-code">{{ info.paletteColors === null ? "—" : `${info.paletteColors} ${t("tools.png-info.colorsUnit")}` }}</dd>
          <dt>{{ t("tools.png-info.chunksLabel") }}</dt>
          <dd class="hy-code">{{ info.chunkCounts.reduce((sum, item) => sum + item.count, 0) }}</dd>
          <dt>{{ t("tools.png-info.crcLabel") }}</dt>
          <dd class="hy-code" :class="{ 'hy-error': info.crcErrors > 0 }">
            {{ info.crcErrors > 0 ? `${t("tools.png-info.crcBad")} × ${info.crcErrors}` : t("tools.png-info.crcOk") }}
          </dd>
        </dl>
        <p class="hy-note hy-code">{{ chunkSummary }}</p>
      </template>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.png-info.textTitle") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.png-info.textHint") }}</p>
      <template v-if="info">
        <div v-if="info.texts.length" id="png-text-list" class="png-text-list">
          <span v-for="(item, index) in info.texts" :key="`${item.keyword}-${index}`" class="hy-chip">
            {{ item.keyword }}{{ item.compressed ? ` (${t("tools.png-info.compressed")})` : "" }}
          </span>
        </div>
        <p v-else class="hy-note">{{ t("tools.png-info.noTexts") }}</p>
        <div class="hy-field hy-field--plain">
          <label for="png-text-input">{{ t("tools.png-info.editorLabel") }}</label>
          <textarea
            id="png-text-input"
            v-model="textInput"
            class="hy-textarea hy-result--mono"
            rows="6"
            spellcheck="false"
            :placeholder="t('tools.png-info.editorPlaceholder')"
          />
        </div>
        <div class="png-actions">
          <button id="png-export" type="button" class="hy-btn hy-btn--primary" @click="exportPng">
            {{ t("tools.png-info.export") }}
          </button>
        </div>
        <p class="hy-note">{{ t("tools.png-info.exportNote") }}</p>
      </template>
      <p v-else id="png-empty" class="hy-note">{{ t("tools.png-info.empty") }}</p>
    </section>
  </div>
</template>

<style scoped>
.png-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 10px 0 6px;
}
.png-file {
  word-break: break-all;
}
.png-sub {
  margin: 16px 0 8px;
  font-size: 15px;
}
.png-text-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
</style>
