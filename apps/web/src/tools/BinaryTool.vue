<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { binaryToText, textToBinary } from "@haoyang/file-tools";

const { t } = useI18n();

const mode = ref<"to" | "from">("to");
const input = ref("HAOYANG");

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return { output: mode.value === "to" ? textToBinary(input.value) : binaryToText(input.value), error: "" };
  } catch {
    return { output: "", error: t("tools.binary.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-file-row">
        <button type="button" class="hy-btn" :class="mode === 'to' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'to'">
          {{ t("tools.binary.encode") }}
        </button>
        <button type="button" class="hy-btn" :class="mode === 'from' ? 'hy-btn--primary' : 'hy-btn--ghost'" @click="mode = 'from'">
          {{ t("tools.binary.decode") }}
        </button>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea"
        rows="5"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
        :placeholder="mode === 'to' ? 'HAOYANG' : '01001000 01101001'"
      />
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
