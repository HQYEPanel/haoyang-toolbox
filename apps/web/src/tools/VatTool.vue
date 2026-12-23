<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcVat, VAT_RATES, type VatFrom } from "@haoyang/life-tools";

const { t } = useI18n();

const amount = ref("113");
const ratePick = ref("13");
const customRate = ref("13");
const from = ref<VatFrom>("gross");

const rate = computed(() => (ratePick.value === "custom" ? Number(customRate.value) : Number(ratePick.value)));

const result = computed(() => {
  try {
    const value = calcVat(Number(amount.value), rate.value, from.value);
    return {
      ok: true as const,
      gross: value.gross.toFixed(2),
      net: value.net.toFixed(2),
      tax: value.tax.toFixed(2),
    };
  } catch {
    return { ok: false as const, error: t("tools.vat.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.vat.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="vat-amount">{{ t("tools.vat.amount") }}</label>
        <input id="vat-amount" v-model="amount" class="hy-input" type="number" min="0" step="0.01" inputmode="decimal" />
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="vat-rate">{{ t("tools.vat.rate") }}</label>
          <select id="vat-rate" v-model="ratePick" class="hy-select">
            <option v-for="item in VAT_RATES" :key="item" :value="String(item)">{{ item }}%</option>
            <option value="custom">{{ t("tools.vat.custom") }}</option>
          </select>
        </div>
        <div v-if="ratePick === 'custom'" class="hy-field hy-field--plain">
          <label for="vat-custom">%</label>
          <input id="vat-custom" v-model="customRate" class="hy-input" type="number" min="0" max="20" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="vat-from">{{ t("tools.vat.from") }}</label>
          <select id="vat-from" v-model="from" class="hy-select">
            <option value="gross">{{ t("tools.vat.gross") }}</option>
            <option value="net">{{ t("tools.vat.net") }}</option>
          </select>
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.vat.gross") }}</dt>
        <dd class="hy-code">{{ result.gross }}</dd>
        <dt>{{ t("tools.vat.net") }}</dt>
        <dd class="hy-code">{{ result.net }}</dd>
        <dt>{{ t("tools.vat.tax") }}</dt>
        <dd class="hy-code">{{ result.tax }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
