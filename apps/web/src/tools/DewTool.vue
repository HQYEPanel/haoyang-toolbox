<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { dewPoint, type DewPointResult } from "@haoyang/life-tools";

const { t } = useI18n();

const temp = ref("22");
const humidity = ref("60");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: DewPointResult | null; error: string }>(() => {
  try {
    return { result: dewPoint(num(temp.value), num(humidity.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.dew.invalid") };
  }
});

const rows = computed(() => {
  const r = parsed.value.result;
  if (!r) return [];
  return [
  { label: t("tools.dew.point"), value: `${r.dew.toFixed(1)} °C` },
  ];
});

</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.dew.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="dew-temp">{{ t("tools.dew.temp") }}</label>
          <input id="dew-temp" v-model="temp" class="hy-input" type="number" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="dew-humidity">{{ t("tools.dew.humidity") }}</label>
          <input id="dew-humidity" v-model="humidity" class="hy-input" type="number" step="1" inputmode="decimal" />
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
