<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { heatIndex, type HeatBand, type HeatIndexResult } from "@haoyang/life-tools";

const { t } = useI18n();

const temp = ref("32");
const humidity = ref("70");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const BAND_KEYS: Record<HeatBand, string> = {
  caution: "tools.heat.caution",
  extreme: "tools.heat.extreme",
  danger: "tools.heat.danger",
  extremeDanger: "tools.heat.extremeDanger",
};

const parsed = computed<{ result: HeatIndexResult | null; error: string }>(() => {
  try {
    return { result: heatIndex(num(temp.value), num(humidity.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.heat.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.heat.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="heat-temp">{{ t("tools.heat.temp") }}</label>
          <input id="heat-temp" v-model="temp" class="hy-input" type="number" min="-20" max="55" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="heat-humidity">{{ t("tools.heat.humidity") }}</label>
          <input id="heat-humidity" v-model="humidity" class="hy-input" type="number" min="10" max="100" step="1" inputmode="decimal" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.heat.index") }}</dt>
        <dd class="hy-code">{{ parsed.result.hiC.toFixed(1) }} °C</dd>
        <dt>{{ t("tools.heat.band") }}</dt>
        <dd class="hy-code">{{ t(BAND_KEYS[parsed.result.band]) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
