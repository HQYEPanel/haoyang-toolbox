<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { linearRegression, parsePointText, predictLinear } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const SAMPLE = "1,2.1\n2,3.9\n3,6.2\n4,7.8\n5,10.1";
const input = ref(SAMPLE);
const predictX = ref("6");

function loadSample(): void {
  input.value = SAMPLE;
  predictX.value = "6";
}

function clearAll(): void {
  input.value = "";
}

const parsed = computed(() => parsePointText(input.value));

const fit = computed<{ data: ReturnType<typeof linearRegression> | null; error: string }>(() => {
  try {
    return { data: linearRegression(parsed.value.points), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return {
      data: null,
      error:
        code === "degenerate"
          ? t("tools.linear-regression.errDegenerate")
          : code === "sample"
            ? t("tools.linear-regression.errSample")
            : t("tools.linear-regression.errInput"),
    };
  }
});

const prediction = computed<number | null>(() => {
  const model = fit.value.data;
  if (!model) return null;
  try {
    return predictLinear(model.slope, model.intercept, readNumber(predictX.value));
  } catch {
    return null;
  }
})
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.linear-regression.title") }}</h2>
        <div class="hy-panel__actions">
          <button id="lr-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button id="lr-clear" type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.linear-regression.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="lr-points">{{ t("tools.linear-regression.pointsLabel") }}</label>
        <textarea id="lr-points" v-model="input" class="hy-textarea hy-result--mono" rows="8" spellcheck="false" :placeholder="t('tools.linear-regression.pointsPlaceholder')" />
      </div>
      <p v-if="parsed.invalid.length" id="lr-invalid" class="hy-note">
        {{ t("tools.linear-regression.invalidLabel") }}
        <span class="hy-code">{{ parsed.invalid.join("；") }}</span>
      </p>

      <p v-if="fit.error" id="lr-error" class="hy-error" role="alert">{{ fit.error }}</p>
      <template v-else-if="fit.data">
        <dl id="lr-result" class="hy-kv lr-result">
          <dt>{{ t("tools.linear-regression.nLabel") }}</dt>
          <dd><span id="lr-n" class="hy-code">{{ fit.data.n }}</span></dd>
          <dt>{{ t("tools.linear-regression.slopeLabel") }}</dt>
          <dd><span id="lr-slope" class="lr-num hy-code">{{ formatSci(fit.data.slope, 6) }}</span></dd>
          <dt>{{ t("tools.linear-regression.interceptLabel") }}</dt>
          <dd><span id="lr-intercept" class="lr-num hy-code">{{ formatSci(fit.data.intercept, 6) }}</span></dd>
          <dt>{{ t("tools.linear-regression.rLabel") }}</dt>
          <dd><span id="lr-r" class="hy-code">{{ formatSci(fit.data.r, 6) }}</span></dd>
          <dt>{{ t("tools.linear-regression.r2Label") }}</dt>
          <dd><span id="lr-r2" class="hy-code">{{ formatSci(fit.data.r2, 6) }}</span></dd>
          <dt>{{ t("tools.linear-regression.sseLabel") }}</dt>
          <dd><span id="lr-sse" class="hy-code">{{ formatSci(fit.data.sse, 6) }}</span></dd>
        </dl>
        <div class="hy-form-row lr-predict-row">
          <div class="hy-field hy-field--plain">
            <label for="lr-x">{{ t("tools.linear-regression.predictLabel") }}</label>
            <input id="lr-x" v-model="predictX" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.linear-regression.predictPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <span class="lr-predict-label">{{ t("tools.linear-regression.predictOutLabel") }}</span>
            <span v-if="prediction !== null" id="lr-pred" class="lr-num hy-code">{{ formatSci(prediction, 6) }}</span>
            <span v-else id="lr-pred-empty" class="hy-note">{{ t("tools.linear-regression.predictEmpty") }}</span>
          </div>
        </div>
      </template>

      <p class="hy-note">{{ t("tools.linear-regression.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.lr-result {
  margin-top: 10px;
  max-width: 560px;
}
.lr-num {
  font-size: 18px;
  font-weight: 700;
}
.lr-predict-row {
  margin-top: 8px;
  max-width: 560px;
}
.lr-predict-label {
  font-size: 13px;
  font-weight: 600;
  opacity: 0.75;
}
</style>
