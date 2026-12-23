<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { fromRoman, toRoman } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref<string | number>("2026");

const parsed = computed<{ output: string; error: string }>(() => {
  const trimmed = String(input.value ?? "").trim();
  if (!trimmed) return { output: "", error: "" };
  try {
    if (/^\d+$/.test(trimmed)) return { output: toRoman(Number(trimmed)), error: "" };
    return { output: String(fromRoman(trimmed)), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { output: "", error: code === "range" ? t("tools.roman.range") : t("tools.roman.invalid") };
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
        <label for="roman-input">{{ t("tools.roman.input") }}</label>
        <input id="roman-input" v-model="input" class="hy-input" type="text" placeholder="2026 / MMXXVI" spellcheck="false" autocomplete="off" />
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
      <p v-else-if="parsed.output" class="hy-result-primary">{{ parsed.output }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
