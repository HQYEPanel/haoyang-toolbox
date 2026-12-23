<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcGjj, GJJ_RATE_HINT } from "@haoyang/life-tools";

const { t } = useI18n();

const base = ref("10000");
const unitRate = ref("7");
const personalRate = ref("7");
const balance = ref("");
const balanceMultiple = ref("");
const baseMultiple = ref("");

function optional(v: string | number): number | undefined {
  const text = String(v).trim();
  return text === "" ? undefined : Number(text);
}

const result = computed(() => {
  try {
    const value = calcGjj({
      base: Number(base.value),
      unitRatePct: Number(unitRate.value),
      personalRatePct: Number(personalRate.value),
      balance: optional(balance.value),
      balanceMultiple: optional(balanceMultiple.value),
      baseMultiple: optional(baseMultiple.value),
    });
    const money = (n: number) => n.toFixed(2);
    return {
      ok: true as const,
      unitMonthly: money(value.unitMonthly),
      personalMonthly: money(value.personalMonthly),
      totalMonthly: money(value.totalMonthly),
      totalYearly: money(value.totalYearly),
      loanByBalance: value.loanByBalance == null ? null : money(value.loanByBalance),
      loanByBase: value.loanByBase == null ? null : money(value.loanByBase),
    };
  } catch {
    return { ok: false as const, error: t("tools.gjj.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.gjj.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="gjj-base">{{ t("tools.gjj.base") }}</label>
          <input id="gjj-base" v-model="base" class="hy-input" type="number" min="0" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gjj-unit">{{ t("tools.gjj.unitRate") }}</label>
          <input id="gjj-unit" v-model="unitRate" class="hy-input" type="number" min="0" max="30" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gjj-personal">{{ t("tools.gjj.personalRate") }}</label>
          <input id="gjj-personal" v-model="personalRate" class="hy-input" type="number" min="0" max="30" step="0.5" inputmode="decimal" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gjj.rateRange", { min: GJJ_RATE_HINT.min, max: GJJ_RATE_HINT.max }) }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="gjj-balance">{{ t("tools.gjj.balance") }}</label>
          <input id="gjj-balance" v-model="balance" class="hy-input" type="number" min="0" step="1000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gjj-balance-mul">{{ t("tools.gjj.balanceMultiple") }}</label>
          <input id="gjj-balance-mul" v-model="balanceMultiple" class="hy-input" type="number" min="0" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gjj-base-mul">{{ t("tools.gjj.baseMultiple") }}</label>
          <input id="gjj-base-mul" v-model="baseMultiple" class="hy-input" type="number" min="0" step="1" inputmode="decimal" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.gjj.note") }}</p>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.gjj.unitMonthly") }}</dt>
        <dd class="hy-code">{{ result.unitMonthly }}</dd>
        <dt>{{ t("tools.gjj.personalMonthly") }}</dt>
        <dd class="hy-code">{{ result.personalMonthly }}</dd>
        <dt>{{ t("tools.gjj.totalMonthly") }}</dt>
        <dd class="hy-code">{{ result.totalMonthly }}</dd>
        <dt>{{ t("tools.gjj.totalYearly") }}</dt>
        <dd class="hy-code">{{ result.totalYearly }}</dd>
        <template v-if="result.loanByBalance">
          <dt>{{ t("tools.gjj.loanByBalance") }}</dt>
          <dd class="hy-code">{{ result.loanByBalance }}</dd>
        </template>
        <template v-if="result.loanByBase">
          <dt>{{ t("tools.gjj.loanByBase") }}</dt>
          <dd class="hy-code">{{ result.loanByBase }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
