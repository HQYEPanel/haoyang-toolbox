<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { arrheniusRate } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const rate1 = ref("1");
const temp1 = ref("25");
const temp2 = ref("35");
const activation = ref("50");

const result = computed(() => {
  try {
    return { data: arrheniusRate(readNumber(rate1.value), readNumber(temp1.value), readNumber(temp2.value), readNumber(activation.value)), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "toolarge" ? t("tools.arrhenius.errTooLarge") : t("tools.arrhenius.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.arrhenius.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.arrhenius.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="arr-k1">{{ t("tools.arrhenius.rate1Label") }}</label>
          <input id="arr-k1" v-model="rate1" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.arrhenius.rate1Placeholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="arr-t1">{{ t("tools.arrhenius.temp1Label") }}</label>
          <input id="arr-t1" v-model="temp1" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.arrhenius.temp1Placeholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="arr-t2">{{ t("tools.arrhenius.temp2Label") }}</label>
          <input id="arr-t2" v-model="temp2" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.arrhenius.temp2Placeholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="arr-ea">{{ t("tools.arrhenius.eaLabel") }}</label>
          <input id="arr-ea" v-model="activation" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.arrhenius.eaPlaceholder')" />
        </div>
      </div>
      <p v-if="result.error" id="arr-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="arr-result" class="hy-kv arr-result">
        <dt>{{ t("tools.arrhenius.ratioLabel") }}</dt>
        <dd><span id="arr-ratio" class="arr-num hy-code">{{ formatSci(result.data.ratio, 5) }}</span></dd>
        <dt>{{ t("tools.arrhenius.rate2Label") }}</dt>
        <dd><span id="arr-k2" class="arr-num hy-code">{{ formatSci(result.data.rateAtTemp2, 5) }}</span></dd>
        <dt>{{ t("tools.arrhenius.tempKLabel") }}</dt>
        <dd><span id="arr-temps" class="hy-code">{{ formatSci(result.data.temp1K, 5) }} K / {{ formatSci(result.data.temp2K, 5) }} K</span></dd>
      </dl>
      <p class="hy-note">{{ t("tools.arrhenius.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.arr-result {
  margin-top: 10px;
  max-width: 560px;
}
.arr-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
