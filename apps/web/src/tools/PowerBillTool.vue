<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcPowerBill, type PowerBillResult } from "@haoyang/life-tools";

const { t } = useI18n();

const usage = ref("350");
const cap1 = ref("240");
const cap2 = ref("400");
const price1 = ref("0.55");
const price2 = ref("0.60");
const price3 = ref("0.85");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: PowerBillResult | null; error: string }>(() => {
  try {
    return { result: calcPowerBill({ kwh: num(usage.value), cap1: num(cap1.value), cap2: num(cap2.value), price1: num(price1.value), price2: num(price2.value), price3: num(price3.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.powerbill.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.powerbill.tier1"), value: `${r.q1.toFixed(1)} · ${money(r.cost1)}` },
  { label: t("tools.powerbill.tier2"), value: `${r.q2.toFixed(1)} · ${money(r.cost2)}` },
  { label: t("tools.powerbill.tier3"), value: `${r.q3.toFixed(1)} · ${money(r.cost3)}` },
  { label: t("tools.powerbill.total"), value: money(r.total) },
  ];
});

const money = (n: number) => n.toFixed(2);
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.powerbill.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="powerbill-usage">{{ t("tools.powerbill.usage") }}</label>
          <input id="powerbill-usage" v-model="usage" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="powerbill-cap1">{{ t("tools.powerbill.cap1") }}</label>
          <input id="powerbill-cap1" v-model="cap1" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="powerbill-cap2">{{ t("tools.powerbill.cap2") }}</label>
          <input id="powerbill-cap2" v-model="cap2" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="powerbill-price1">{{ t("tools.powerbill.price1") }}</label>
          <input id="powerbill-price1" v-model="price1" class="hy-input" type="number" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="powerbill-price2">{{ t("tools.powerbill.price2") }}</label>
          <input id="powerbill-price2" v-model="price2" class="hy-input" type="number" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="powerbill-price3">{{ t("tools.powerbill.price3") }}</label>
          <input id="powerbill-price3" v-model="price3" class="hy-input" type="number" step="0.01" inputmode="decimal" />
        </div>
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
