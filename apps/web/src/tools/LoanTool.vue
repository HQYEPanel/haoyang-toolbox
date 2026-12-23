<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcLoan, type LoanMode } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("1000000");
const years = ref("30");
const rate = ref("4.9");
const mode = ref<LoanMode>("equal");

const result = computed(() => {
  try {
    const value = calcLoan({
      amount: Number(amount.value),
      years: Number(years.value),
      rate: Number(rate.value),
      mode: mode.value,
    });
    const money = (n: number) => n.toFixed(2);
    return {
      ok: true as const,
      first: money(value.first),
      last: money(value.last),
      interest: money(value.interest),
      total: money(value.total),
      months: value.months,
    };
  } catch {
    return { ok: false as const, error: t("tools.loan.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.loan.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="loan-amount">{{ t("tools.loan.amount") }}</label>
          <input id="loan-amount" v-model="amount" class="hy-input" type="number" min="1" step="1000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="loan-years">{{ t("tools.loan.years") }}</label>
          <input id="loan-years" v-model="years" class="hy-input" type="number" min="0.5" max="50" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="loan-rate">{{ t("tools.loan.rate") }}</label>
          <input id="loan-rate" v-model="rate" class="hy-input" type="number" min="0" max="36" step="0.05" inputmode="decimal" />
        </div>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="loan-mode">{{ t("tools.loan.mode") }}</label>
        <select id="loan-mode" v-model="mode" class="hy-select">
          <option value="equal">{{ t("tools.loan.equal") }}</option>
          <option value="principal">{{ t("tools.loan.principal") }}</option>
        </select>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.loan.first") }}</dt>
        <dd class="hy-code">{{ result.first }}</dd>
        <dt>{{ t("tools.loan.last") }}</dt>
        <dd class="hy-code">{{ result.last }}</dd>
        <dt>{{ t("tools.loan.interest") }}</dt>
        <dd class="hy-code">{{ result.interest }}</dd>
        <dt>{{ t("tools.loan.total") }}</dt>
        <dd class="hy-code">{{ result.total }}</dd>
        <dt>{{ t("tools.loan.months") }}</dt>
        <dd class="hy-code">{{ result.months }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
