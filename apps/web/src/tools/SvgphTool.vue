<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { svgPlaceholder } from "@haoyang/image-tools";

const { t } = useI18n();

const width = ref<string | number>(320);
const height = ref<string | number>(180);
const bg = ref("#e8eee9");
const fg = ref("#5b6560");
const label = ref("");

function numOf(value: string | number, fallback: number): number {
  const raw = String(value ?? "").trim();
  if (raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

const svg = computed(() => svgPlaceholder(numOf(width.value, 320), numOf(height.value, 180), bg.value, fg.value, label.value));
const src = computed(() => `data:image/svg+xml;utf8,${encodeURIComponent(svg.value)}`);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="svg-grid">
        <div class="hy-field hy-field--plain">
          <label for="svgph-width">{{ t("tools.svgph.width") }}</label>
          <input id="svgph-width" v-model="width" class="hy-input" type="number" min="16" max="2000" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="svgph-height">{{ t("tools.svgph.height") }}</label>
          <input id="svgph-height" v-model="height" class="hy-input" type="number" min="16" max="2000" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="svgph-bg">{{ t("tools.svgph.bg") }}</label>
          <input id="svgph-bg" v-model="bg" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="svgph-fg">{{ t("tools.svgph.fg") }}</label>
          <input id="svgph-fg" v-model="fg" class="hy-input hy-code" type="text" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="svgph-text">{{ t("tools.svgph.text") }}</label>
        <input id="svgph-text" v-model="label" class="hy-input" type="text" autocomplete="off" />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="svg"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <div class="svg-preview">
        <img :src="src" :alt="label.trim() || `${width}×${height}`" />
      </div>
      <textarea
        id="svgph-output"
        class="hy-textarea hy-code"
        :value="svg"
        readonly
        rows="8"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.svg-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}
.svg-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 150px;
  margin-bottom: 10px;
  padding: 10px;
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  background: var(--hy-surface-2);
}
.svg-preview img {
  max-width: 100%;
  max-height: 260px;
  object-fit: contain;
}
@media (max-width: 640px) {
  .svg-grid {
    grid-template-columns: 1fr;
  }
}
</style>
