<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatBytes, IMAGE_LIMITS, imageTypeLabel, isImageFile } from "@haoyang/image-tools";

const { t } = useI18n();
const fileInput = ref<HTMLInputElement | null>(null);
const info = ref<{ name: string; type: string; size: number } | null>(null);
const dataUrl = ref("");
const error = ref("");
let readSeq = 0;

function pick(): void {
  fileInput.value?.click();
}

function onFile(event: Event): void {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  // 立即重置 input，保证选错文件或重复选择同一文件时仍能再次触发 change
  target.value = "";
  if (!isImageFile(file)) {
    error.value = t("tools.image-base64.invalid");
    return;
  }
  if (file.size > IMAGE_LIMITS.compress) {
    error.value = t("common.tool.tooLarge");
    return;
  }
  error.value = "";
  const seq = ++readSeq;
  info.value = { name: file.name, type: imageTypeLabel(file), size: file.size };
  const reader = new FileReader();
  reader.onload = () => {
    if (seq !== readSeq) return;
    dataUrl.value = typeof reader.result === "string" ? reader.result : "";
  };
  reader.onerror = () => {
    if (seq !== readSeq) return;
    dataUrl.value = "";
    error.value = t("tools.image-base64.readError");
  };
  reader.readAsDataURL(file);
}

function clearAll(): void {
  readSeq += 1;
  info.value = null;
  dataUrl.value = "";
  error.value = "";
  if (fileInput.value) fileInput.value.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-file-row">
        <input
          ref="fileInput"
          class="hy-hidden-input"
          type="file"
          accept="image/*"
          tabindex="-1"
          @change="onFile"
        />
        <button type="button" class="hy-btn hy-btn--primary" @click="pick">
          {{ dataUrl ? t("tools.image-base64.rechoose") : t("tools.image-base64.choose") }}
        </button>
        <button
          type="button"
          class="hy-btn hy-btn--ghost"
          :disabled="!dataUrl && !info && !error"
          @click="clearAll"
        >
          {{ t("common.tool.actions.clear") }}
        </button>
      </div>

      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <template v-if="dataUrl && info">
        <img class="hy-preview" :src="dataUrl" :alt="t('tools.image-base64.preview')" />
        <p class="hy-meta-line">
          {{
            t("tools.image-base64.fileInfo", {
              name: info.name,
              type: info.type,
              size: formatBytes(info.size),
            })
          }}
        </p>
      </template>
      <p v-else-if="!error" class="hy-note">{{ t("tools.image-base64.empty") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.image-base64.outputLabel") }}</h2>
        <CopyButton
          :text="dataUrl"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <textarea
        class="hy-textarea"
        :value="dataUrl"
        :aria-label="t('tools.image-base64.outputLabel')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
