<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { numberStats, type NumberStats } from "@haoyang/life-tools";

const { t } = useI18n();

const input = ref("88 92 76 81 95");

const parsed = computed<{ result: NumberStats | null; error: string }>(() => {
  try {
    return { result: numberStats(input.value), error: "" };
  } catch {
    return { result: null, error: t("tools.stats.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.stats.count"), value: String(r.count) },
    { label: t("tools.stats.sum"), value: String(r.sum) },
    { label: t("tools.stats.avg"), value: r.avg.toFixed(2) },
    { label: t("tools.stats.median"), value: String(r.median) },
    { label: t("tools.stats.min"), value: String(r.min) },
    { label: t("tools.stats.max"), value: String(r.max) },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.stats.hint") }}</p>
      <textarea
        v-model="input"
        class="hy-textarea hy-result--mono"
        rows="8"
        spellcheck="false"
        :aria-label="t('common.tool.input')"
      />
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
