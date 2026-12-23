<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcInstallment, type InstallmentMode, type InstallmentResult } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("6000");
const preset = ref("12");
const custom = ref("18");
const fee = ref("0.6");
const mode = ref<InstallmentMode>("perPeriod");

function num(input: string | number): number {
  const raw = String(input ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: InstallmentResult | null; error: string }>(() => {
  try {
    const periods = preset.value === "custom" ? num(custom.value) : Number(preset.value);
    return {
      result: calcInstallment({ amount: num(amount.value), periods, feeRate: num(fee.value), mode: mode.value }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.installment.invalid") };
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
      <p class="hy-note">{{ t("tools.installment.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="inst-amount">{{ t("tools.installment.amount") }}</label>
          <input id="inst-amount" v-model="amount" class="hy-input" type="number" min="0" step="500" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inst-fee">{{ t("tools.installment.fee") }}</label>
          <input id="inst-fee" v-model="fee" class="hy-input" type="number" min="0" max="20" step="0.05" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inst-periods">{{ t("tools.installment.periods") }}</label>
          <select id="inst-periods" v-model="preset" class="hy-select">
            <option v-for="p in ['3', '6', '12', '24']" :key="p" :value="p">{{ p }}</option>
            <option value="custom">{{ t("tools.installment.custom") }}</option>
          </select>
        </div>
        <div v-if="preset === 'custom'" class="hy-field hy-field--plain">
          <label for="inst-custom">{{ t("tools.installment.periods") }}</label>
          <input id="inst-custom" v-model="custom" class="hy-input" type="number" min="2" max="36" step="1" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="inst-mode">{{ t("tools.installment.mode") }}</label>
          <select id="inst-mode" v-model="mode" class="hy-select">
            <option value="perPeriod">{{ t("tools.installment.perPeriod") }}</option>
            <option value="upfront">{{ t("tools.installment.upfront") }}</option>
          </select>
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.installment.monthly") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.monthly) }}</dd>
        <dt>{{ t("tools.installment.feeEach") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.feeEach) }}</dd>
        <dt>{{ t("tools.installment.feeTotal") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.feeTotal) }}</dd>
        <dt>{{ t("tools.installment.total") }}</dt>
        <dd class="hy-code">{{ money(parsed.result.total) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
