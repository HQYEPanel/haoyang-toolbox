<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import exifr from "exifr";
import { IMAGE_LIMITS } from "@haoyang/image-tools";
import { useImageTool } from "./useImageTool";

const { t } = useI18n();

interface ExifRow {
  label: string;
  value: string;
}

const rows = ref<ExifRow[]>([]);
const empty = ref(false);

function formatExifValue(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value) && value.every((item) => typeof item === "string" || typeof item === "number")) {
    return value.join(", ");
  }
  if (typeof value === "object" && !ArrayBuffer.isView(value)) {
    try {
      const json = JSON.stringify(value);
      return json && json !== "{}" ? json : null;
    } catch {
      return null;
    }
  }
  return null;
}

let parseSeq = 0;

const { fileInput, image, preview, error, pick, onFile, reset, showBlob } = useImageTool({
  limit: IMAGE_LIMITS.compress,
  tooLarge: () => t("tools.exif.tooLarge"),
  bad: () => t("common.tool.badImage"),
  onImage: async (_loaded, file) => {
    const seq = ++parseSeq;
    rows.value = [];
    empty.value = false;
    showBlob(file);
    try {
      const data = (await exifr.parse(file, { translateKeys: true, translateValues: true })) as
        | Record<string, unknown>
        | undefined;
      if (seq !== parseSeq) return;
      if (!data || Object.keys(data).length === 0) {
        empty.value = true;
        return;
      }
      rows.value = Object.entries(data)
        .map(([label, value]) => {
          const formatted = formatExifValue(value);
          return formatted ? { label, value: formatted } : null;
        })
        .filter((row): row is ExifRow => row !== null)
        .slice(0, 80);
      if (rows.value.length === 0) empty.value = true;
    } catch {
      if (seq !== parseSeq) return;
      rows.value = [];
      empty.value = true;
    }
  },
});
// 模板中的 ref="fileInput" 会写入这个 ref；这里显式引用一次，避免被判定为未使用
void fileInput;
void image;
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
      <p class="hy-note">{{ t("tools.exif.hint") }}</p>
      <input ref="fileInput" class="hy-hidden-input" type="file" accept="image/*" tabindex="-1" @change="onFile" />
      <div class="hy-file-row">
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ image ? t("common.tool.actions.rechoose") : t("common.tool.actions.choose") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <img v-if="preview" class="hy-preview" :src="preview" :alt="t('tools.exif.name')" />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="rows.length" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else-if="empty" class="hy-note">{{ t("tools.exif.empty") }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
