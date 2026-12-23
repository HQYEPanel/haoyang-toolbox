<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcShoufu, type ShoufuResult } from "@haoyang/life-tools";

const { t } = useI18n();

const price = ref("3000000");
const downPct = ref("30");
const rate = ref("3.5");
const years = ref("30");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: ShoufuResult | null; error: string }>(() => {
  try {
    return { result: calcShoufu(num(price.value), num(downPct.value), num(rate.value), num(years.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.shoufu.invalid") };
  }
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.shoufu.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sf-price">{{ t("tools.shoufu.price") }}</label>
          <input id="sf-price" v-model="price" class="hy-input" type="number" min="0" step="10000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sf-down">{{ t("tools.shoufu.downPct") }}</label>
          <input id="sf-down" v-model="downPct" class="hy-input" type="number" min="0" max="100" step="5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sf-rate">{{ t("tools.shoufu.rate") }}</label>
          <input id="sf-rate" v-model="rate" class="hy-input" type="number" min="0" max="36" step="0.05" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sf-years">{{ t("tools.shoufu.years") }}</label>
          <input id="sf-years" v-model="years" class="hy-input" type="number" min="0.5" max="50" step="1" inputmode="decimal" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.shoufu.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.shoufu.downPayment") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.downPayment) }}</dd>
        <dt>{{ t("tools.shoufu.loanAmount") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.loanAmount) }}</dd>
        <dt>{{ t("tools.shoufu.monthly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.monthlyPayment) }}</dd>
        <dt>{{ t("tools.shoufu.interest") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.totalInterest) }}</dd>
        <dt>{{ t("tools.shoufu.total") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.totalPayment) }}</dd>
        <dt>{{ t("tools.shoufu.months") }}</dt>
        <dd class="hy-code">{{ parsed.result.months }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
