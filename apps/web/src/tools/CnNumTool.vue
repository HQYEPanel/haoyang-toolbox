<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { chineseToNumber, numberToChinese } from "@haoyang/culture-tools";

const { t } = useI18n();

const input = ref("12345");

const parsed = computed(() => {
  const trimmed = input.value.trim();
  if (!trimmed) return { output: "", error: "" };
  try {
    const output = /^-?\d+$/.test(trimmed) ? numberToChinese(Number(trimmed)) : String(chineseToNumber(trimmed));
    return { output, error: "" };
  } catch {
    return { output: "", error: t("tools.cnnum.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="cnnum-input">{{ t("tools.cnnum.placeholder") }}</label>
        <input
          id="cnnum-input"
          v-model="input"
          class="hy-input"
          type="text"
          inputmode="text"
          :placeholder="t('tools.cnnum.placeholder')"
          spellcheck="false"
          autocomplete="off"
        />
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
        <CopyButton
          :text="parsed.output"
          :label="t('common.tool.actions.copy')"
          :copied-label="t('common.tool.actions.copied')"
          :failed-label="t('common.tool.actions.copyFailed')"
          :disabled="parsed.output === ''"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <p v-else-if="parsed.output" class="hy-result hy-result--mono">{{ parsed.output }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
