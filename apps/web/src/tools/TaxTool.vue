<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcSalaryTax } from "@haoyang/life-tools";

const { t } = useI18n();

const income = ref("20000");
const insurance = ref("3000");
const extra = ref("2000");
const month = ref("1");

const result = computed(() => {
  try {
    const value = calcSalaryTax({
      income: Number(income.value),
      insurance: Number(insurance.value),
      extra: Number(extra.value),
      month: Number(month.value),
    });
    return {
      ok: true as const,
      taxable: value.taxable.toFixed(2),
      yearTax: value.yearTax.toFixed(2),
      monthTax: value.monthTax.toFixed(2),
      rate: `${(value.rate * 100).toFixed(0)}%`,
    };
  } catch {
    return { ok: false as const, error: t("tools.tax.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.tax.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tax-income">{{ t("tools.tax.income") }}</label>
          <input id="tax-income" v-model="income" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tax-insurance">{{ t("tools.tax.insurance") }}</label>
          <input id="tax-insurance" v-model="insurance" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tax-extra">{{ t("tools.tax.extra") }}</label>
          <input id="tax-extra" v-model="extra" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tax-month">{{ t("tools.tax.month") }}</label>
          <input id="tax-month" v-model="month" class="hy-input" type="number" min="1" max="12" step="1" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.tax.monthTax") }}</dt>
        <dd class="hy-code">{{ result.monthTax }}</dd>
        <dt>{{ t("tools.tax.yearTax") }}</dt>
        <dd class="hy-code">{{ result.yearTax }}</dd>
        <dt>{{ t("tools.tax.taxable") }}</dt>
        <dd class="hy-code">{{ result.taxable }}</dd>
        <dt>{{ t("tools.tax.rate") }}</dt>
        <dd class="hy-code">{{ result.rate }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
