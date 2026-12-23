<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { toRmbUpper } from "@haoyang/text-tools";

const { t } = useI18n();
const input = ref("1234.56");

const result = computed<{ text: string; error: string }>(() => {
  if (input.value.trim() === "") return { text: "", error: "" };
  try {
    return { text: toRmbUpper(input.value), error: "" };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    return {
      text: "",
      error: reason === "tooBig" ? t("tools.rmb.tooBig") : t("tools.rmb.invalid"),
    };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
        <div class="hy-panel__actions">
          <CopyButton
            :text="result.text"
            :label="t('common.tool.actions.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
          />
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
      <div class="hy-field hy-field--plain">
        <label for="rmb-amount">{{ t("tools.rmb.amount") }}</label>
        <input
          id="rmb-amount"
          v-model="input"
          class="hy-input"
          type="text"
          inputmode="decimal"
          placeholder="1234.56"
          autocomplete="off"
          spellcheck="false"
        />
      </div>
      <p v-if="result.error" class="hy-error" role="alert">{{ result.error }}</p>
      <p v-if="result.text" class="hy-result" aria-live="polite">{{ result.text }}</p>
    </section>
  </div>
</template>
