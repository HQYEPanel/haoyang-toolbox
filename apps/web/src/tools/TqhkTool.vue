<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcTqhk, type TqhkMode, type TqhkResult } from "@haoyang/life-tools";

const { t } = useI18n();

const mode = ref<TqhkMode>("payoff");
const originalAmount = ref("1000000");
const remainingPrincipal = ref("");
const originalMonths = ref("360");
const paidMonths = ref("36");
const rate = ref("3.5");
const prepay = ref("100000");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

function optional(input: string | number): number | undefined {
  const raw = String(input ?? "").trim();
  return raw === "" ? undefined : Number(raw);
}

const parsed = computed<{ result: TqhkResult | null; error: string }>(() => {
  try {
    return {
      result: calcTqhk({
        originalAmount: optional(originalAmount.value),
        remainingPrincipal: optional(remainingPrincipal.value),
        originalMonths: num(originalMonths.value),
        paidMonths: num(paidMonths.value),
        annualRatePct: num(rate.value),
        mode: mode.value,
        prepayAmount: mode.value === "shorten" ? num(prepay.value) : 0,
      }),
      error: "",
    };
  } catch (err) {
    const key = err instanceof Error && err.message === "payment_too_low" ? "paymentLow" : "invalid";
    return { result: null, error: t(`tools.tqhk.${key}`) };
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
      <p class="hy-note">{{ t("tools.tqhk.hint") }}</p>
      <div class="hy-seg">
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'payoff' }" @click="mode = 'payoff'">
          {{ t("tools.tqhk.modePayoff") }}
        </button>
        <button type="button" class="hy-btn" :class="{ 'hy-btn--active': mode === 'shorten' }" @click="mode = 'shorten'">
          {{ t("tools.tqhk.modeShorten") }}
        </button>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="tqhk-original">{{ t("tools.tqhk.originalAmount") }}</label>
          <input id="tqhk-original" v-model="originalAmount" class="hy-input" type="number" min="0" step="10000" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tqhk-remaining">{{ t("tools.tqhk.remaining") }}</label>
          <input
            id="tqhk-remaining"
            v-model="remainingPrincipal"
            class="hy-input"
            type="number"
            min="0"
            step="10000"
            inputmode="decimal"
            :placeholder="t('tools.tqhk.remainingPh')"
          />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tqhk-original-months">{{ t("tools.tqhk.originalMonths") }}</label>
          <input id="tqhk-original-months" v-model="originalMonths" class="hy-input" type="number" min="1" max="600" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tqhk-paid-months">{{ t("tools.tqhk.paidMonths") }}</label>
          <input id="tqhk-paid-months" v-model="paidMonths" class="hy-input" type="number" min="0" max="600" step="1" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="tqhk-rate">{{ t("tools.tqhk.rate") }}</label>
          <input id="tqhk-rate" v-model="rate" class="hy-input" type="number" min="0" max="36" step="0.05" inputmode="decimal" />
        </div>
        <div v-if="mode === 'shorten'" class="hy-field hy-field--plain">
          <label for="tqhk-prepay">{{ t("tools.tqhk.prepay") }}</label>
          <input id="tqhk-prepay" v-model="prepay" class="hy-input" type="number" min="0" step="10000" inputmode="decimal" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.tqhk.assumptions") }}</p>
      <p class="hy-note">{{ t("tools.tqhk.note") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.tqhk.monthlyPayment") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.monthlyPayment) }}</dd>
        <dt>{{ t("tools.tqhk.remainingPrincipal") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.remainingPrincipal) }}</dd>
        <dt>{{ t("tools.tqhk.remMonthsBefore") }}</dt>
        <dd class="hy-code">{{ parsed.result.remainingMonthsBefore }}</dd>
        <dt>{{ t("tools.tqhk.remInterestBefore") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.remainingInterestBefore) }}</dd>
        <dt>{{ t("tools.tqhk.remMonthsAfter") }}</dt>
        <dd class="hy-code">{{ parsed.result.remainingMonthsAfter }}</dd>
        <dt>{{ t("tools.tqhk.remInterestAfter") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.remainingInterestAfter) }}</dd>
        <dt>{{ t("tools.tqhk.interestSaved") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.interestSaved) }}</dd>
        <dt>{{ t("tools.tqhk.prepayUsed") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.prepayAmount) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
