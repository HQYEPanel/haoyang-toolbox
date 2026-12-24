<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { beerAbsorbance, beerConcentration } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"abs" | "conc">("abs");
const epsilon = ref("15000");
const pathCm = ref("1");
const concentration = ref("0.0001");
const absorbance = ref("1.5");

const fromConcentration = computed(() => {
  try {
    return { data: beerAbsorbance(readNumber(epsilon.value), readNumber(concentration.value), readNumber(pathCm.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.beer-lambert.errInput") };
  }
});

const fromAbsorbance = computed(() => {
  try {
    const value = beerConcentration(readNumber(absorbance.value), readNumber(epsilon.value), readNumber(pathCm.value));
    return { value, error: "" };
  } catch {
    return { value: Number.NaN, error: t("tools.beer-lambert.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.beer-lambert.title") }}</h2>
        <div class="hy-chips">
          <button
            id="bl-tab-abs"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'abs' }"
            @click="tab = 'abs'"
          >
            {{ t("tools.beer-lambert.tabs.abs") }}
          </button>
          <button
            id="bl-tab-conc"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'conc' }"
            @click="tab = 'conc'"
          >
            {{ t("tools.beer-lambert.tabs.conc") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.beer-lambert.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="bl-eps">{{ t("tools.beer-lambert.epsilonLabel") }}</label>
          <input id="bl-eps" v-model="epsilon" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beer-lambert.epsilonPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bl-path">{{ t("tools.beer-lambert.pathLabel") }}</label>
          <input id="bl-path" v-model="pathCm" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beer-lambert.pathPlaceholder')" />
        </div>
        <div v-if="tab === 'abs'" class="hy-field hy-field--plain">
          <label for="bl-c">{{ t("tools.beer-lambert.concLabel") }}</label>
          <input id="bl-c" v-model="concentration" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beer-lambert.concPlaceholder')" />
        </div>
        <div v-else class="hy-field hy-field--plain">
          <label for="bl-a">{{ t("tools.beer-lambert.absLabel") }}</label>
          <input id="bl-a" v-model="absorbance" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.beer-lambert.absPlaceholder')" />
        </div>
      </div>

      <template v-if="tab === 'abs'">
        <p v-if="fromConcentration.error" id="bl-error" class="hy-error" role="alert">{{ fromConcentration.error }}</p>
        <dl v-else-if="fromConcentration.data" id="bl-result" class="hy-kv bl-result">
          <dt>{{ t("tools.beer-lambert.absResultLabel") }}</dt>
          <dd><span id="bl-abs-out" class="bl-num hy-code">{{ formatSci(fromConcentration.data.absorbance, 5) }}</span></dd>
          <dt>{{ t("tools.beer-lambert.transLabel") }}</dt>
          <dd>
            <span id="bl-trans-out" class="bl-num hy-code">{{ formatSci(fromConcentration.data.transmittance * 100, 5) }}</span> %
            <span class="hy-note">（{{ formatSci(fromConcentration.data.transmittance, 5) }}）</span>
          </dd>
        </dl>
      </template>
      <template v-else>
        <p v-if="fromAbsorbance.error" id="bl-error" class="hy-error" role="alert">{{ fromAbsorbance.error }}</p>
        <dl v-else id="bl-result" class="hy-kv bl-result">
          <dt>{{ t("tools.beer-lambert.concResultLabel") }}</dt>
          <dd><span id="bl-conc-out" class="bl-num hy-code">{{ formatSci(fromAbsorbance.value, 5) }}</span> mol/L</dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.beer-lambert.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.bl-result {
  margin-top: 10px;
  max-width: 560px;
}
.bl-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
