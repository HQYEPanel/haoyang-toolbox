<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcTrip, type TripResult } from "@haoyang/life-tools";

const { t } = useI18n();

const km = ref("320");
const per100 = ref("7.5");
const price = ref("7.8");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: TripResult | null; error: string }>(() => {
  try {
    return { result: calcTrip({ km: num(km.value), per100: num(per100.value), price: num(price.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.trip.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.trip.liters"), value: r.liters.toFixed(2) },
  { label: t("tools.trip.cost"), value: money(r.cost) },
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
      <p class="hy-note">{{ t("tools.trip.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="trip-km">{{ t("tools.trip.km") }}</label>
          <input id="trip-km" v-model="km" class="hy-input" type="number" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="trip-per100">{{ t("tools.trip.per100") }}</label>
          <input id="trip-per100" v-model="per100" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="trip-price">{{ t("tools.trip.price") }}</label>
          <input id="trip-price" v-model="price" class="hy-input" type="number" step="0.1" inputmode="decimal" />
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
