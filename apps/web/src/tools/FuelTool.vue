<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  calcFuelTrip,
  FUEL_REF_PRICES,
  type FuelGrade,
  type FuelTripResult,
} from "@haoyang/life-tools";

const { t } = useI18n();

const distance = ref("300");
const rate = ref("7.5");
const price = ref("8");
const roundTrip = ref(false);
const regionKey = ref(FUEL_REF_PRICES[0].regionKey);
const grade = ref<FuelGrade>("95");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const region = computed(() => FUEL_REF_PRICES.find((item) => item.regionKey === regionKey.value) ?? FUEL_REF_PRICES[0]);

const parsed = computed<{ result: FuelTripResult | null; error: string }>(() => {
  try {
    return {
      result: calcFuelTrip({
        distanceKm: num(distance.value),
        litersPer100: num(rate.value),
        pricePerLiter: num(price.value),
        roundTrip: roundTrip.value,
      }),
      error: "",
    };
  } catch {
    return { result: null, error: t("tools.fuel.invalid") };
  }
});

function applyRef(): void {
  price.value = String(region.value[grade.value].toFixed(2));
}

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
    { label: t("tools.fuel.totalKm"), value: r.distanceKm.toFixed(1) },
    { label: t("tools.fuel.liters"), value: r.liters.toFixed(2) },
    { label: t("tools.fuel.cost"), value: `¥${r.cost.toFixed(2)}` },
    { label: t("tools.fuel.perKm"), value: `¥${r.costPerKm.toFixed(2)}` },
  ];
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.fuel.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="fuel-distance">{{ t("tools.fuel.distance") }}</label>
          <input id="fuel-distance" v-model="distance" class="hy-input" type="number" min="0" step="10" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fuel-rate">{{ t("tools.fuel.rate") }}</label>
          <input id="fuel-rate" v-model="rate" class="hy-input" type="number" min="0" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="fuel-price">{{ t("tools.fuel.price") }}</label>
          <input id="fuel-price" v-model="price" class="hy-input" type="number" min="0" step="0.1" inputmode="decimal" />
        </div>
      </div>
      <label class="hy-check">
        <input v-model="roundTrip" type="checkbox" />
        <span>{{ t("tools.fuel.roundTrip") }}</span>
      </label>
      <div class="hy-note">
        <div style="font-weight: 600">{{ t("tools.fuel.refTitle") }}</div>
        <p style="margin: 4px 0 8px">{{ t("tools.fuel.refHint") }}</p>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="fuel-region">{{ t("tools.fuel.region") }}</label>
            <select id="fuel-region" v-model="regionKey" class="hy-select">
              <option v-for="item in FUEL_REF_PRICES" :key="item.regionKey" :value="item.regionKey">
                {{ t(`tools.fuel.regionNames.${item.regionKey}`) }}
              </option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <label for="fuel-grade">{{ t("tools.fuel.grade") }}</label>
            <select id="fuel-grade" v-model="grade" class="hy-select">
              <option value="92">{{ t("tools.fuel.g92") }}</option>
              <option value="95">{{ t("tools.fuel.g95") }}</option>
              <option value="98">{{ t("tools.fuel.g98") }}</option>
              <option value="0">{{ t("tools.fuel.g0") }}</option>
            </select>
          </div>
          <div class="hy-field hy-field--plain">
            <button type="button" class="hy-btn hy-btn--ghost" @click="applyRef">
              {{ t("tools.fuel.applyRef") }} ({{ region[grade].toFixed(2) }})
            </button>
          </div>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.fuel.note") }}</p>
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
