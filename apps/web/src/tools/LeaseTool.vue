<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcLease, type LeaseResult } from "@haoyang/life-tools";

const { t } = useI18n();

const rent = ref("4500");
const deposit = ref("1");
const agency = ref("1");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: LeaseResult | null; error: string }>(() => {
  try {
    return { result: calcLease({ rent: num(rent.value), deposit: num(deposit.value), agency: num(agency.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.lease.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.lease.depositPay"), value: money(r.depositPay) },
  { label: t("tools.lease.agencyPay"), value: money(r.agencyPay) },
  { label: t("tools.lease.first"), value: money(r.first) },
  { label: t("tools.lease.yearly"), value: money(r.yearly) },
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
      <p class="hy-note">{{ t("tools.lease.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="lease-rent">{{ t("tools.lease.rent") }}</label>
          <input id="lease-rent" v-model="rent" class="hy-input" type="number" step="100" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lease-deposit">{{ t("tools.lease.deposit") }}</label>
          <input id="lease-deposit" v-model="deposit" class="hy-input" type="number" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="lease-agency">{{ t("tools.lease.agency") }}</label>
          <input id="lease-agency" v-model="agency" class="hy-input" type="number" step="0.5" inputmode="decimal" />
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
