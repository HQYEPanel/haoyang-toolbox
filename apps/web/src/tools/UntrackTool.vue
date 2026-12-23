<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { stripTracking } from "@haoyang/file-tools";

const { t } = useI18n();

const input = ref("https://example.com/zh-CN?utm_source=wechat&utm_medium=social&fbclid=abc&page=2");

const parsed = computed<{ output: string; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { output: "", error: "" };
  try {
    return { output: stripTracking(raw), error: "" };
  } catch {
    return { output: "", error: t("tools.untrack.invalid") };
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
        <label for="untrack-input">{{ t("tools.untrack.placeholder") }}</label>
        <textarea
          id="untrack-input"
          v-model="input"
          class="hy-textarea"
          rows="5"
          spellcheck="false"
          :placeholder="t('tools.untrack.placeholder')"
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
      <textarea
        v-else
        class="hy-textarea hy-result--mono"
        :value="parsed.output"
        readonly
        rows="5"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
