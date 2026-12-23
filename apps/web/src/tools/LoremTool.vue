<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { loremText } from "@haoyang/text-tools";

const { t } = useI18n();

const count = ref<string | number>(2);
const output = computed(() => loremText(Number(count.value)));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="lorem-row">
        <label for="lorem-count" class="lorem-label">{{ t("tools.lorem.count") }}</label>
        <input id="lorem-count" v-model.number="count" class="hy-range" type="range" min="1" max="8" step="1" />
        <span class="lorem-value">{{ count }}</span>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
        />
      </div>
      <textarea
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="12"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.lorem-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.lorem-label {
  font-size: 13px;
  color: var(--hy-muted);
  white-space: nowrap;
}
.lorem-value {
  min-width: 20px;
  text-align: center;
  font-family: var(--hy-mono);
  font-weight: 700;
  color: var(--hy-accent-strong);
}
</style>
