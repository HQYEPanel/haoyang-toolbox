<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { createUlid } from "@haoyang/file-tools";

const { t } = useI18n();

const count = ref(5);
const output = ref("");

function generate(): void {
  const n = Math.min(50, Math.max(1, Math.trunc(Number(count.value) || 1)));
  count.value = n;
  output.value = Array.from({ length: n }, () => createUlid()).join("\n");
}

function clearAll(): void {
  output.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="ulid-count">{{ t("tools.ulid.count") }}</label>
        <input
          id="ulid-count"
          v-model.number="count"
          class="hy-input"
          type="number"
          min="1"
          max="50"
          inputmode="numeric"
        />
      </div>
      <div class="hy-seg">
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">
          {{ t("common.tool.actions.generate") }}
        </button>
        <button type="button" class="hy-btn hy-btn--ghost" :disabled="output === ''" @click="clearAll">
          {{ t("common.tool.actions.clear") }}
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
          :disabled="output === ''"
        />
      </div>
      <textarea
        class="hy-textarea"
        :value="output"
        :aria-label="t('common.tool.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
