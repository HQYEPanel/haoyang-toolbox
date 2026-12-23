<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcBmi } from "@haoyang/life-tools";

const { t } = useI18n();

const height = ref("170");
const weight = ref("65");

const result = computed(() => {
  try {
    const value = calcBmi(Number(height.value), Number(weight.value));
    return { ok: true as const, bmi: value.bmi.toFixed(1), band: t(`tools.bmi.${value.band}`) };
  } catch {
    return { ok: false as const, error: t("tools.bmi.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.bmi.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="bmi-height">{{ t("tools.bmi.height") }}</label>
          <input id="bmi-height" v-model="height" class="hy-input" type="number" min="1" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bmi-weight">{{ t("tools.bmi.weight") }}</label>
          <input id="bmi-weight" v-model="weight" class="hy-input" type="number" min="1" step="0.1" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>BMI</dt>
        <dd class="hy-code">{{ result.bmi }}</dd>
        <dt>{{ t("tools.bmi.name") }}</dt>
        <dd>{{ result.band }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
