<script setup lang="ts">
import { ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { wrapByMeasure } from "@haoyang/image-tools";
import { triggerDownload } from "./imageRuntime";

const { t } = useI18n();

const MAX_HEIGHT = 12000;

const text = ref("你好\n点开就能用");
const preview = ref("");

function render(): void {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = 720;
  const padding = 40;
  const font = "32px sans-serif";
  const lineHeight = 48;
  ctx.font = font;
  const lines = wrapByMeasure((value) => ctx.measureText(value).width, text.value || " ", width - padding * 2);
  canvas.width = width;
  const maxLines = Math.max(1, Math.floor((MAX_HEIGHT - padding * 2) / lineHeight));
  const shown = lines.slice(0, maxLines);
  canvas.height = Math.max(200, padding * 2 + Math.max(1, shown.length) * lineHeight);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#171717";
  ctx.font = font;
  ctx.textBaseline = "top";
  shown.forEach((line, index) => ctx.fillText(line, padding, padding + index * lineHeight));
  preview.value = canvas.toDataURL("image/png");
}

watch(text, render, { immediate: true });

function download(): void {
  if (!preview.value) return;
  triggerDownload(preview.value, "text.png");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.textimg.hint") }}</p>
      <textarea
        id="textimg-input"
        v-model="text"
        class="hy-textarea"
        rows="6"
        :aria-label="t('common.tool.input')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="!preview" @click="download">
          {{ t("common.tool.actions.download") }}
        </button>
      </div>
      <div class="ti-preview">
        <img id="textimg-preview" :src="preview" alt="" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.ti-preview {
  display: flex;
  justify-content: center;
  padding: 10px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.ti-preview img {
  max-width: 100%;
  border-radius: 6px;
}
</style>
