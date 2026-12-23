<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatCode, minifyCode } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref("");
const output = ref("");
const error = ref("");

function run(action: "format" | "minify"): void {
  error.value = "";
  try {
    output.value = action === "format" ? formatCode(input.value, "html") : minifyCode(input.value, "html");
  } catch {
    output.value = "";
    error.value = t("common.tool.error", { message: t("tools.html.name") });
  }
}
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <textarea
        id="html-input"
        v-model="input"
        class="hy-textarea hy-code"
        rows="12"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
      <div class="code-actions">
        <button type="button" class="hy-btn hy-btn--primary" @click="run('format')">{{ t("tools.html.format") }}</button>
        <button type="button" class="hy-btn" @click="run('minify')">{{ t("tools.html.minify") }}</button>
        <button type="button" class="hy-btn hy-btn--ghost" @click="input = ''; output = ''; error = ''">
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
      <p v-if="error" class="hy-error" role="alert">{{ error }}</p>
      <textarea
        id="html-output"
        class="hy-textarea hy-code"
        :value="output"
        readonly
        rows="14"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>

<style scoped>
.code-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
</style>
