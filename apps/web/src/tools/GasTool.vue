<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { fuelEconomy, type FuelEconomyResult } from "@haoyang/life-tools";

const { t } = useI18n();

const km = ref("500");
const liters = ref("40");
const price = ref("8");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

function optional(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: FuelEconomyResult | null; error: string }>(() => {
  try {
    return { result: fuelEconomy(num(km.value), num(liters.value), optional(price.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.gas.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.gas.per100"), value: r.per100.toFixed(2) },
  { label: t("tools.gas.perKm"), value: r.perKm == null ? "—" : money(r.perKm) },
  { label: t("tools.gas.total"), value: r.total == null ? "—" : money(r.total) },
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
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="gas-km">{{ t("tools.gas.km") }}</label>
          <input id="gas-km" v-model="km" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gas-liters">{{ t("tools.gas.liters") }}</label>
          <input id="gas-liters" v-model="liters" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="gas-price">{{ t("tools.gas.price") }}</label>
          <input id="gas-price" v-model="price" class="hy-input" type="number" step="0.1" inputmode="decimal" />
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
