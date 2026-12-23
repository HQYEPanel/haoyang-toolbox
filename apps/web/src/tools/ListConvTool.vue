<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { formatList, parseList, type ListMode } from "@haoyang/dev-tools";

const { t } = useI18n();

const input = ref("苹果\n香蕉\n橙子");
const mode = ref<ListMode>("json");

const MODES: ListMode[] = ["json", "csv", "sql", "lines"];

const parsed = computed<{ output: string; error: string }>(() => {
  try {
    return { output: formatList(parseList(input.value), mode.value), error: "" };
  } catch {
    return { output: "", error: t("tools.listconv.invalid") };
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
        <label for="listconv-mode">{{ t("tools.listconv.mode") }}</label>
        <select id="listconv-mode" v-model="mode" class="hy-select">
          <option v-for="m in MODES" :key="m" :value="m">{{ t(`tools.listconv.${m}`) }}</option>
        </select>
      </div>
      <textarea
        id="listconv-input"
        v-model="input"
        class="hy-textarea"
        rows="8"
        spellcheck="false"
        :aria-label="t('tools.listconv.placeholder')"
        :placeholder="t('tools.listconv.placeholder')"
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
          :disabled="parsed.error !== ''"
        />
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <textarea
        v-else
        class="hy-textarea hy-result--mono"
        :value="parsed.output"
        readonly
        rows="8"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
