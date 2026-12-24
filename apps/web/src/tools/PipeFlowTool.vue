<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { pipeFlow } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const diameterMm = ref("50");
const flowM3h = ref("10");
const density = ref("1000");
const viscosity = ref("1");
const lengthM = ref("100");
const roughnessMm = ref("0.045");

const result = computed(() => {
  try {
    const data = pipeFlow({
      diameterM: readNumber(diameterMm.value) / 1000,
      flowM3PerS: readNumber(flowM3h.value) / 3600,
      densityKgM3: readNumber(density.value),
      viscosityPaS: readNumber(viscosity.value) / 1000,
      lengthM: readNumber(lengthM.value),
      roughnessM: readNumber(roughnessMm.value) / 1000,
    });
    return { data, error: "" };
  } catch {
    return { data: null, error: t("tools.pipe-flow.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pipe-flow.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.pipe-flow.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="pf-d">{{ t("tools.pipe-flow.diameterLabel") }}</label>
          <input id="pf-d" v-model="diameterMm" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pipe-flow.diameterPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pf-q">{{ t("tools.pipe-flow.flowLabel") }}</label>
          <input id="pf-q" v-model="flowM3h" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pipe-flow.flowPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pf-rho">{{ t("tools.pipe-flow.densityLabel") }}</label>
          <input id="pf-rho" v-model="density" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pipe-flow.densityPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pf-mu">{{ t("tools.pipe-flow.viscosityLabel") }}</label>
          <input id="pf-mu" v-model="viscosity" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pipe-flow.viscosityPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pf-l">{{ t("tools.pipe-flow.lengthLabel") }}</label>
          <input id="pf-l" v-model="lengthM" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pipe-flow.lengthPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pf-rough">{{ t("tools.pipe-flow.roughnessLabel") }}</label>
          <input id="pf-rough" v-model="roughnessMm" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pipe-flow.roughnessPlaceholder')" />
        </div>
      </div>
      <p v-if="result.error" id="pf-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="pf-result" class="hy-kv pf-result">
        <dt>{{ t("tools.pipe-flow.velocityLabel") }}</dt>
        <dd><span id="pf-v" class="pf-num hy-code">{{ formatSci(result.data.velocityMS, 5) }}</span> m/s</dd>
        <dt>{{ t("tools.pipe-flow.reynoldsLabel") }}</dt>
        <dd><span id="pf-re" class="pf-num hy-code">{{ formatSci(result.data.reynolds, 6) }}</span></dd>
        <dt>{{ t("tools.pipe-flow.regimeLabel") }}</dt>
        <dd><span id="pf-regime" class="hy-code">{{ t(`tools.pipe-flow.regimes.${result.data.regime}`) }}</span></dd>
        <dt>{{ t("tools.pipe-flow.frictionLabel") }}</dt>
        <dd><span id="pf-f" class="hy-code">{{ formatSci(result.data.frictionFactor, 5) }}</span></dd>
        <dt>{{ t("tools.pipe-flow.pressureLabel") }}</dt>
        <dd><span id="pf-dp" class="pf-num hy-code">{{ formatSci(result.data.pressureDropPa / 1000, 5) }}</span> kPa</dd>
        <dt>{{ t("tools.pipe-flow.headLabel") }}</dt>
        <dd><span id="pf-hf" class="hy-code">{{ formatSci(result.data.headLossM, 5) }}</span> m</dd>
      </dl>
      <p class="hy-note">{{ t("tools.pipe-flow.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.pf-result {
  margin-top: 10px;
  max-width: 560px;
}
.pf-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
