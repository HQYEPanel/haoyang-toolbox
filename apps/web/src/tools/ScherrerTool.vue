<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { scherrerSize } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const shapeFactor = ref("0.9");
const wavelength = ref("1.5406");
const fwhm = ref("0.5");
const theta = ref("14.22");

const result = computed(() => {
  try {
    return { data: scherrerSize(readNumber(shapeFactor.value), readNumber(wavelength.value), readNumber(fwhm.value), readNumber(theta.value)), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "toolarge" ? t("tools.scherrer.errTooLarge") : t("tools.scherrer.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.scherrer.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.scherrer.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="sch-k">{{ t("tools.scherrer.kLabel") }}</label>
          <input id="sch-k" v-model="shapeFactor" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.scherrer.kPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sch-lambda">{{ t("tools.scherrer.lambdaLabel") }}</label>
          <input id="sch-lambda" v-model="wavelength" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.scherrer.lambdaPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sch-fwhm">{{ t("tools.scherrer.fwhmLabel") }}</label>
          <input id="sch-fwhm" v-model="fwhm" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.scherrer.fwhmPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="sch-theta">{{ t("tools.scherrer.thetaLabel") }}</label>
          <input id="sch-theta" v-model="theta" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.scherrer.thetaPlaceholder')" />
        </div>
      </div>
      <p v-if="result.error" id="sch-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="sch-result" class="hy-kv sch-result">
        <dt>{{ t("tools.scherrer.sizeLabel") }}</dt>
        <dd><span id="sch-size" class="sch-num hy-code">{{ formatSci(result.data.sizeNm, 5) }}</span> nm</dd>
        <dt>{{ t("tools.scherrer.sizeALabel") }}</dt>
        <dd><span id="sch-size-a" class="hy-code">{{ formatSci(result.data.sizeA, 5) }}</span> Å</dd>
        <dt>{{ t("tools.scherrer.fwhmRadLabel") }}</dt>
        <dd><span id="sch-fwhm-rad" class="hy-code">{{ formatSci(result.data.fwhmRad, 5) }}</span> rad</dd>
      </dl>
      <p class="hy-note">{{ t("tools.scherrer.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.sch-result {
  margin-top: 10px;
  max-width: 560px;
}
.sch-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
