<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { validateFapiao } from "@haoyang/life-tools";

const { t } = useI18n();

const code = ref("044031800111");
const number = ref("12345678");

const parsed = computed<{ ok: boolean; summary: string; rows: { label: string; value: string }[] }>(() => {
  const result = validateFapiao(code.value, number.value);
  return {
    ok: result.ok,
    summary: t(`tools.fapiao.sum.${result.summaryKey}`),
    rows: result.fields.map((field) => ({
      label: t(`tools.fapiao.field.${field.field}`),
      value: `${field.value || "—"} · ${t(`tools.fapiao.detail.${field.detailKey}`)} · ${
        field.ok ? t("tools.fapiao.pass") : t("tools.fapiao.fail")
      }`,
    })),
  };
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.fapiao.hint") }}</p>
      <div class="fp-grid">
        <div class="hy-field hy-field--plain">
          <label for="fapiao-code">{{ t("tools.fapiao.code") }}</label>
          <input
            id="fapiao-code"
            v-model="code"
            class="hy-input hy-code"
            type="text"
            inputmode="numeric"
            :placeholder="t('tools.fapiao.codePh')"
            autocomplete="off"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fapiao-number">{{ t("tools.fapiao.number") }}</label>
          <input
            id="fapiao-number"
            v-model="number"
            class="hy-input hy-code"
            type="text"
            inputmode="numeric"
            :placeholder="t('tools.fapiao.numberPh')"
            autocomplete="off"
          />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="!parsed.ok" class="hy-error" role="alert">{{ parsed.summary }}</p>
      <dl v-if="parsed.rows.length" class="hy-kv">
        <template v-if="parsed.ok">
          <dt>{{ t("tools.fapiao.result") }}</dt>
          <dd id="fapiao-summary" class="hy-code">{{ parsed.summary }}</dd>
        </template>
        <template v-for="row in parsed.rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p class="hy-note">{{ t("tools.fapiao.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.fp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
@media (max-width: 640px) {
  .fp-grid {
    grid-template-columns: 1fr;
  }
}
</style>
