<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { generateUuids } from "@haoyang/file-tools";

const { t } = useI18n();
const count = ref(5);
const output = ref("");

function generate(): void {
  const n = Math.min(50, Math.max(1, Math.trunc(Number(count.value) || 1)));
  count.value = n;
  output.value = generateUuids(n).join("\n");
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-form-row">
        <div class="hy-field" style="flex: 0 1 200px">
          <label for="uuid-count">{{ t("tools.uuid.count") }}</label>
          <input
            id="uuid-count"
            v-model.number="count"
            class="hy-input"
            type="number"
            min="1"
            max="50"
            step="1"
          />
        </div>
      </div>
      <div class="hy-panel__actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">
          {{ t("common.tool.actions.generate") }}
        </button>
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
        class="hy-textarea hy-textarea--short"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
