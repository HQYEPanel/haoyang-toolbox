<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { windChill, type WindChillResult } from "@haoyang/life-tools";

const { t } = useI18n();

const temp = ref("-5");
const speed = ref("25");

function num(value: string | number): number {
  const raw = String(value ?? "").trim();
  return raw === "" ? Number.NaN : Number(raw);
}

const parsed = computed<{ result: WindChillResult | null; error: string }>(() => {
  try {
    return { result: windChill(num(temp.value), num(speed.value)), error: "" };
  } catch {
    return { result: null, error: t("tools.wind.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.wind.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="wind-temp">{{ t("tools.wind.temp") }}</label>
          <input id="wind-temp" v-model="temp" class="hy-input" type="number" min="-50" max="20" step="0.5" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="wind-speed">{{ t("tools.wind.speed") }}</label>
          <input id="wind-speed" v-model="speed" class="hy-input" type="number" min="0" max="150" step="1" inputmode="decimal" />
        </div>
      </div>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="parsed.error" class="hy-error" role="alert">{{ parsed.error }}</p>
      <dl v-else-if="parsed.result" class="hy-kv">
        <dt>{{ t("tools.wind.feels") }}</dt>
        <dd class="hy-code">{{ parsed.result.feels.toFixed(1) }} °C</dd>
        <dt>{{ t("tools.wind.note") }}</dt>
        <dd class="hy-code">{{ parsed.result.applicable ? t("tools.wind.ok") : t("tools.wind.skip") }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
