<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { beamDeflection, type BeamSupport } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<BeamSupport>("cantilever");
const elasticModulus = ref("210");
const width = ref("20");
const height = ref("40");
const length = ref("1");
const load = ref("100");

const result = computed(() => {
  try {
    const data = beamDeflection({
      support: tab.value,
      elasticModulusGpa: readNumber(elasticModulus.value),
      widthMm: readNumber(width.value),
      heightMm: readNumber(height.value),
      lengthM: readNumber(length.value),
      loadN: readNumber(load.value),
    });
    return { data, error: "" };
  } catch {
    return { data: null, error: t("tools.beam-deflection.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.beam-deflection.title") }}</h2>
        <div class="hy-chips">
          <button
            id="beam-tab-cant"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'cantilever' }"
            @click="tab = 'cantilever'"
          >
            {{ t("tools.beam-deflection.tabs.cantilever") }}
          </button>
          <button
            id="beam-tab-simple"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'simply' }"
            @click="tab = 'simply'"
          >
            {{ t("tools.beam-deflection.tabs.simply") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.beam-deflection.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="beam-e">{{ t("tools.beam-deflection.eLabel") }}</label>
          <input id="beam-e" v-model="elasticModulus" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beam-deflection.ePlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-b">{{ t("tools.beam-deflection.widthLabel") }}</label>
          <input id="beam-b" v-model="width" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beam-deflection.widthPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-h">{{ t("tools.beam-deflection.heightLabel") }}</label>
          <input id="beam-h" v-model="height" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beam-deflection.heightPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-l">{{ t("tools.beam-deflection.lengthLabel") }}</label>
          <input id="beam-l" v-model="length" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beam-deflection.lengthPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="beam-f">{{ t("tools.beam-deflection.loadLabel") }}</label>
          <input id="beam-f" v-model="load" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beam-deflection.loadPlaceholder')" />
        </div>
      </div>
      <p v-if="result.error" id="beam-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="beam-result" class="hy-kv beam-result">
        <dt>{{ t("tools.beam-deflection.inertiaLabel") }}</dt>
        <dd>
          <span id="beam-i" class="hy-code">{{ formatSci(result.data.inertiaCm4, 5) }}</span> cm⁴
          <span class="hy-note">（{{ formatSci(result.data.inertiaMm4, 5) }} mm⁴）</span>
        </dd>
        <dt>{{ t("tools.beam-deflection.deflectionLabel") }}</dt>
        <dd><span id="beam-delta" class="beam-num hy-code">{{ formatSci(result.data.deflectionMm, 5) }}</span> mm</dd>
        <dt>{{ t("tools.beam-deflection.momentLabel") }}</dt>
        <dd><span id="beam-m" class="hy-code">{{ formatSci(result.data.maxMomentNm, 5) }}</span> N·m</dd>
        <dt>{{ t("tools.beam-deflection.stressLabel") }}</dt>
        <dd><span id="beam-sigma" class="beam-num hy-code">{{ formatSci(result.data.maxStressMpa, 5) }}</span> MPa</dd>
      </dl>
      <p class="hy-note">{{ t("tools.beam-deflection.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.beam-result {
  margin-top: 10px;
  max-width: 560px;
}
.beam-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
