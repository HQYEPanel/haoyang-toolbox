<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcPercent, type PercentMode } from "@haoyang/life-tools";

const { t } = useI18n();

const MODES: PercentMode[] = ["of", "add", "sub", "ratio"];

const mode = ref<PercentMode>("of");
const rate = ref("15");
const base = ref("200");
const part = ref("50");
const whole = ref("200");

const result = computed(() => {
  try {
    if (mode.value === "ratio") {
      const value = calcPercent("ratio", Number(part.value), Number(whole.value));
      return { ok: true as const, text: `${Number(value.toFixed(2))}%` };
    }
    const value = calcPercent(mode.value, Number(rate.value), Number(base.value));
    return { ok: true as const, text: String(Number(value.toFixed(4))) };
  } catch {
    return { ok: false as const, error: t("tools.percent.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <div class="hy-field hy-field--plain">
        <label for="percent-mode">{{ t("tools.percent.mode") }}</label>
        <select id="percent-mode" v-model="mode" class="hy-select">
          <option v-for="item in MODES" :key="item" :value="item">{{ t(`tools.percent.${item}`) }}</option>
        </select>
      </div>
      <div v-if="mode !== 'ratio'" class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="percent-rate">{{ t("tools.percent.rate") }}</label>
          <input id="percent-rate" v-model="rate" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="percent-base">{{ t("tools.percent.base") }}</label>
          <input id="percent-base" v-model="base" class="hy-input" type="number" step="0.01" inputmode="decimal" />
        </div>
      </div>
      <div v-else class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="percent-part">{{ t("tools.percent.part") }}</label>
          <input id="percent-part" v-model="part" class="hy-input" type="number" step="0.01" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="percent-whole">{{ t("tools.percent.whole") }}</label>
          <input id="percent-whole" v-model="whole" class="hy-input" type="number" step="0.01" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <p v-if="result.ok" class="hy-result hy-result--mono">{{ result.text }}</p>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
