<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { renderMarkdown } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref("");
const html = computed(() => renderMarkdown(input.value));

function fillSample(): void {
  input.value = t("tools.markdown-preview.sample");
}

function clearAll(): void {
  input.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.markdown-preview.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.markdown-preview.preview") }}</h2>
      </div>
      <div
        class="hy-markdown hy-markdown-preview"
        :aria-label="t('tools.markdown-preview.preview')"
        role="region"
        v-html="html"
      />
    </section>
  </div>
</template>
