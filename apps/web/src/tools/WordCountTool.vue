<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { wordCount } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("");

const stats = computed(() => wordCount(input.value));

const rows = computed(() => [
  { label: t("tools.wordcount.chars"), value: stats.value.chars },
  { label: t("tools.wordcount.charsNoSpace"), value: stats.value.charsNoSpace },
  { label: t("tools.wordcount.words"), value: stats.value.words },
  { label: t("tools.wordcount.lines"), value: stats.value.lines },
  { label: t("tools.wordcount.cjk"), value: stats.value.cjk },
]);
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
        rows="12"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
    </section>
  </div>
</template>
