<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { splitCash, type CashResult } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("186.7");

const parsed = computed<{ result: CashResult | null; error: string }>(() => {
  try {
    const raw = String(amount.value ?? "").trim();
    return { result: splitCash(raw === "" ? Number.NaN : Number(raw)), error: "" };
  } catch {
    return { result: null, error: t("tools.cash.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.cash.notes"), value: String(r.notes) },
    ...r.rows.map((row) => ({ label: `${row.label} ${t("tools.cash.yuan")}`, value: String(row.count) })),
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.cash.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="cash-amount">{{ t("tools.cash.amount") }}</label>
        <input id="cash-amount" v-model="amount" class="hy-input" type="number" min="0.1" step="1" inputmode="decimal" />
      </div>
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
