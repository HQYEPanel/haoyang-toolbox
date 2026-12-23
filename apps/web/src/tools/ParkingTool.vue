<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcParking, type ParkingResult } from "@haoyang/life-tools";

const { t } = useI18n();

const minutes = ref("90");
const free = ref("15");
const rate = ref("8");
const unit = ref("15");
const cap = ref("80");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: ParkingResult | null; error: string }>(() => {
  try {
    return { result: calcParking({ minutes: num(minutes.value), free: num(free.value), rate: num(rate.value), unit: num(unit.value), cap: num(cap.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.parking.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.parking.billable"), value: String(r.billable) },
  { label: t("tools.parking.fee"), value: money(r.fee) },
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
      <p class="hy-note">{{ t("tools.parking.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="parking-minutes">{{ t("tools.parking.minutes") }}</label>
          <input id="parking-minutes" v-model="minutes" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parking-free">{{ t("tools.parking.free") }}</label>
          <input id="parking-free" v-model="free" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parking-rate">{{ t("tools.parking.rate") }}</label>
          <input id="parking-rate" v-model="rate" class="hy-input" type="number" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parking-unit">{{ t("tools.parking.unit") }}</label>
          <input id="parking-unit" v-model="unit" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parking-cap">{{ t("tools.parking.cap") }}</label>
          <input id="parking-cap" v-model="cap" class="hy-input" type="number" step="1" inputmode="decimal" />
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
