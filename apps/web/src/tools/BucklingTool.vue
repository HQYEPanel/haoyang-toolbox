<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { BUCKLING_EFFECTIVE_LENGTH, eulerBuckling, type BucklingEnd } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const ENDS = Object.keys(BUCKLING_EFFECTIVE_LENGTH) as BucklingEnd[];

const end = ref<BucklingEnd>("pinned");
const elasticModulus = ref("210");
const width = ref("20");
const height = ref("40");
const length = ref("2");

const result = computed(() => {
  try {
    return {
      data: eulerBuckling({
        end: end.value,
        elasticModulusGpa: readNumber(elasticModulus.value),
        widthMm: readNumber(width.value),
        heightMm: readNumber(height.value),
        lengthM: readNumber(length.value),
      }),
      error: "",
    };
  } catch {
    return { data: null, error: t("tools.buckling.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.buckling.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.buckling.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain buck-end-field">
          <label for="buck-end">{{ t("tools.buckling.endLabel") }}</label>
          <select id="buck-end" v-model="end" class="hy-select">
            <option v-for="item in ENDS" :key="item" :value="item">{{ t(`tools.buckling.ends.${item}`) }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="buck-e">{{ t("tools.buckling.eLabel") }}</label>
          <input id="buck-e" v-model="elasticModulus" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buckling.ePlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="buck-b">{{ t("tools.buckling.widthLabel") }}</label>
          <input id="buck-b" v-model="width" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buckling.widthPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="buck-h">{{ t("tools.buckling.heightLabel") }}</label>
          <input id="buck-h" v-model="height" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buckling.heightPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="buck-l">{{ t("tools.buckling.lengthLabel") }}</label>
          <input id="buck-l" v-model="length" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buckling.lengthPlaceholder')" />
        </div>
      </div>
      <p v-if="result.error" id="buck-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="buck-result" class="hy-kv buck-result">
        <dt>{{ t("tools.buckling.loadLabel") }}</dt>
        <dd><span id="buck-pcr" class="buck-num hy-code">{{ formatSci(result.data.criticalLoadKn, 5) }}</span> kN</dd>
        <dt>{{ t("tools.buckling.factorLabel") }}</dt>
        <dd><span id="buck-factor" class="hy-code">{{ formatSci(result.data.effectiveLengthFactor, 4) }}</span></dd>
        <dt>{{ t("tools.buckling.effectiveLabel") }}</dt>
        <dd><span id="buck-kl" class="hy-code">{{ formatSci(result.data.effectiveLengthM, 5) }}</span> m</dd>
        <dt>{{ t("tools.buckling.inertiaLabel") }}</dt>
        <dd>
          <span id="buck-i" class="hy-code">{{ formatSci(result.data.inertiaMm4, 5) }}</span> mm⁴
          <span class="hy-note">（{{ formatSci(result.data.inertiaM4 * 1e8, 4) }} cm⁴）</span>
        </dd>
      </dl>
      <p class="hy-note">{{ t("tools.buckling.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.buck-result {
  margin-top: 10px;
  max-width: 560px;
}
.buck-end-field {
  min-width: 200px;
}
.buck-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
