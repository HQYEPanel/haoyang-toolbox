<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { generatePassword, type PasswordCharset } from "@haoyang/file-tools";

const { t } = useI18n();
const length = ref(16);
const lower = ref(true);
const upper = ref(true);
const number = ref(true);
const symbol = ref(true);
const output = ref("");
const error = ref("");

function generate(): void {
  const charsets: PasswordCharset[] = [];
  if (lower.value) charsets.push("lower");
  if (upper.value) charsets.push("upper");
  if (number.value) charsets.push("number");
  if (symbol.value) charsets.push("symbol");
  try {
    output.value = generatePassword({ length: length.value, charsets });
    error.value = "";
  } catch {
    output.value = "";
    error.value = t("tools.password.needSet");
  }
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>

      <div class="hy-options">
        <label class="hy-option" for="pwd-length">
          {{ t("tools.password.length") }}
          <strong class="hy-code">{{ length }}</strong>
        </label>
        <input
          id="pwd-length"
          v-model.number="length"
          class="hy-range"
          type="range"
          min="4"
          max="64"
          step="1"
        />
      </div>

      <div class="hy-options">
        <label class="hy-option">
          <input v-model="lower" type="checkbox" />
          {{ t("tools.password.lower") }}
        </label>
        <label class="hy-option">
          <input v-model="upper" type="checkbox" />
          {{ t("tools.password.upper") }}
        </label>
        <label class="hy-option">
          <input v-model="number" type="checkbox" />
          {{ t("tools.password.number") }}
        </label>
        <label class="hy-option">
          <input v-model="symbol" type="checkbox" />
          {{ t("tools.password.symbol") }}
        </label>
      </div>

      <div class="hy-panel__actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="generate">
          {{ t("common.tool.actions.generate") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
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
