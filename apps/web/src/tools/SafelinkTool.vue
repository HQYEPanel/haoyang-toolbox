<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { decodeSafelink } from "@haoyang/file-tools";

const { t } = useI18n();

const input = ref(
  "https://nam06.safelinks.protection.outlook.com/?url=https%3A%2F%2Fexample.com%2Fzh-CN&data=05",
);

const parsed = computed<{ output: string; error: string }>(() => {
  const raw = input.value.trim();
  if (!raw) return { output: "", error: "" };
  try {
    return { output: decodeSafelink(raw), error: "" };
  } catch {
    return { output: "", error: t("tools.safelink.invalid") };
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
        <label for="safelink-input">{{ t("tools.safelink.placeholder") }}</label>
        <textarea
          id="safelink-input"
          v-model="input"
          class="hy-textarea"
          rows="5"
          spellcheck="false"
          :placeholder="t('tools.safelink.placeholder')"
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
