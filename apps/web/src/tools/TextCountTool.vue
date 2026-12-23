<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { countText } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("");
const stats = computed(() => countText(input.value));

const items = computed(() => [
  { key: "chars", value: stats.value.chars },
  { key: "charsNoSpace", value: stats.value.charsNoSpace },
  { key: "chinese", value: stats.value.chinese },
  { key: "words", value: stats.value.words },
  { key: "lines", value: stats.value.lines },
  { key: "paragraphs", value: stats.value.paragraphs },
]);

function fillSample(): void {
  input.value = t("tools.text-count.sample");
}
</script>

<template>
  <div class="tool-stack">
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
            @click="input = ''"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        :placeholder="t('tools.text-count.placeholder')"
        :aria-label="t('common.tool.input')"
        spellcheck="false"
      />
    </section>

    <div class="hy-stats">
      <div v-for="item in items" :key="item.key" class="hy-stat">
        <span class="hy-stat__value">{{ item.value }}</span>
        <span class="hy-stat__label">{{ t(`tools.text-count.${item.key}`) }}</span>
      </div>
    </div>
  </div>
</template>
