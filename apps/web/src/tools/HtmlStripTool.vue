<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { stripHtml } from "@haoyang/text-tools";

const { t } = useI18n();

const input = ref('<p>欢迎来到 <strong>昊炀开源工具箱</strong>。<a href="https://example.com/">打开网站</a></p>');
const output = computed(() => stripHtml(input.value));
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <textarea
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="10"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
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
      <textarea
        class="hy-textarea hy-result--mono"
        :value="output"
        readonly
        rows="10"
        spellcheck="false"
        :aria-label="t('common.tool.output')"
      />
    </section>
  </div>
</template>
