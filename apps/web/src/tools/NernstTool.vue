<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { nernstPotential } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const e0 = ref("0.34");
const electrons = ref("2");
const quotient = ref("0.01");
const tempC = ref("25");

const result = computed(() => {
  try {
    return { data: nernstPotential(readNumber(e0.value), readNumber(electrons.value), readNumber(quotient.value), readNumber(tempC.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.nernst.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.nernst.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.nernst.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="nernst-e0">{{ t("tools.nernst.e0Label") }}</label>
          <input id="nernst-e0" v-model="e0" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.nernst.e0Placeholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nernst-n">{{ t("tools.nernst.nLabel") }}</label>
          <input id="nernst-n" v-model="electrons" class="hy-input hy-result--mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :placeholder="t('tools.nernst.nPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nernst-q">{{ t("tools.nernst.qLabel") }}</label>
          <input id="nernst-q" v-model="quotient" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.nernst.qPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nernst-temp">{{ t("tools.nernst.tempLabel") }}</label>
          <input id="nernst-temp" v-model="tempC" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.nernst.tempPlaceholder')" />
        </div>
      </div>
      <p v-if="result.error" id="nernst-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="nernst-result" class="hy-kv nernst-result">
        <dt>{{ t("tools.nernst.potentialLabel") }}</dt>
        <dd><span id="nernst-e" class="nernst-num hy-code">{{ formatSci(result.data.potential, 5) }}</span> V</dd>
        <dt>{{ t("tools.nernst.slopeLabel") }}</dt>
        <dd><span id="nernst-slope" class="hy-code">{{ formatSci(result.data.slopePerDecade, 4) }}</span> V/decade</dd>
        <dt>{{ t("tools.nernst.tempKLabel") }}</dt>
        <dd><span id="nernst-tempk" class="hy-code">{{ formatSci(result.data.temperatureK, 5) }}</span> K</dd>
      </dl>
      <p class="hy-note">{{ t("tools.nernst.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.nernst-result {
  margin-top: 10px;
  max-width: 560px;
}
.nernst-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
