<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { jsonToTypeScript } from "@haoyang/dev-tools";

const { t } = useI18n();

/** JSON 示例放在组件内，避免语言包把花括号当作插值占位符。 */
const SAMPLE = '{"id":1,"name":"Haoyang","tags":["json","ts"],"profile":{"active":true}}';

const input = ref("");
const output = ref("");
const error = ref("");

function generate(): void {
  if (!input.value.trim()) return;
  try {
    output.value = jsonToTypeScript(input.value);
    error.value = "";
  } catch (err) {
    output.value = "";
    error.value =
      err instanceof Error && err.message === "tooLarge"
        ? t("tools.json-to-ts.tooLarge")
        : t("tools.json-to-ts.invalid");
  }
}

function fillSample(): void {
  input.value = SAMPLE;
  output.value = "";
  error.value = "";
}

function clearAll(): void {
  input.value = "";
  output.value = "";
  error.value = "";
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.json-to-ts.input") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="fillSample">
            {{ t("common.tool.actions.sample") }}
          </button>
          <button
            type="button"
            class="hy-btn hy-btn--ghost"
            :disabled="input === '' && output === ''"
            @click="clearAll"
          >
            {{ t("common.tool.actions.clear") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.json-to-ts.hint") }}</p>
      <textarea
        v-model="input"
        class="hy-textarea"
        :aria-label="t('tools.json-to-ts.input')"
        spellcheck="false"
      />
      <div class="hy-seg">
        <button
          type="button"
          class="hy-btn hy-btn--primary"
          :disabled="input.trim() === ''"
          @click="generate"
        >
          {{ t("tools.json-to-ts.generate") }}
        </button>
      </div>
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.json-to-ts.output") }}</h2>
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
        :aria-label="t('tools.json-to-ts.output')"
        readonly
        spellcheck="false"
      />
    </section>
  </div>
</template>
