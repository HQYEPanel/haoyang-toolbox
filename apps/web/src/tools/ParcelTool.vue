<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcParcel, type ParcelResult } from "@haoyang/life-tools";

const { t } = useI18n();

const length = ref("40");
const width = ref("30");
const height = ref("20");
const weight = ref("2");
const divisor = ref("6000");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: ParcelResult | null; error: string }>(() => {
  try {
    return { result: calcParcel({ length: num(length.value), width: num(width.value), height: num(height.value), kg: num(weight.value), divisor: num(divisor.value) }), error: "" };
  } catch {
    return { result: null, error: t("tools.parcel.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.parcel.volume"), value: r.volume.toFixed(2) },
  { label: t("tools.parcel.volumetric"), value: r.volumetric.toFixed(2) },
  { label: t("tools.parcel.actual"), value: r.actual.toFixed(2) },
  { label: t("tools.parcel.chargeable"), value: r.chargeable.toFixed(2) },
  ];
});

</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.parcel.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="parcel-length">{{ t("tools.parcel.length") }}</label>
          <input id="parcel-length" v-model="length" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parcel-width">{{ t("tools.parcel.width") }}</label>
          <input id="parcel-width" v-model="width" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parcel-height">{{ t("tools.parcel.height") }}</label>
          <input id="parcel-height" v-model="height" class="hy-input" type="number" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parcel-weight">{{ t("tools.parcel.weight") }}</label>
          <input id="parcel-weight" v-model="weight" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="parcel-divisor">{{ t("tools.parcel.divisor") }}</label>
          <select id="parcel-divisor" v-model="divisor" class="hy-select">
            <option value="5000">{{ t("tools.parcel.air") }}</option>
            <option value="6000">{{ t("tools.parcel.common") }}</option>
            <option value="8000">{{ t("tools.parcel.sea") }}</option>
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
        <template v-for="row in rows" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd class="hy-code">{{ row.value }}</dd>
        </template>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
