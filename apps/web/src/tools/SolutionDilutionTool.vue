<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { dilutionPlan, soluteMass } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"dilute" | "mass">("dilute");

const stockConc = ref("10");
const targetConc = ref("1");
const targetVolume = ref("100");

const molarity = ref("0.5");
const volumeL = ref("0.25");
const molarMass = ref("58.44");

const dilution = computed(() => {
  try {
    const plan = dilutionPlan(readNumber(stockConc.value), readNumber(targetConc.value), readNumber(targetVolume.value));
    return { plan, error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { plan: null, error: code === "concentration" ? t("tools.solution-dilution.errConc") : t("tools.solution-dilution.errInput") };
  }
});

const mass = computed(() => {
  try {
    return { data: soluteMass(readNumber(molarity.value), readNumber(volumeL.value), readNumber(molarMass.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.solution-dilution.massErr") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.solution-dilution.title") }}</h2>
        <div class="hy-chips">
          <button
            id="sd-tab-dilute"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'dilute' }"
            @click="tab = 'dilute'"
          >
            {{ t("tools.solution-dilution.tabs.dilute") }}
          </button>
          <button
            id="sd-tab-mass"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'mass' }"
            @click="tab = 'mass'"
          >
            {{ t("tools.solution-dilution.tabs.mass") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.solution-dilution.hint") }}</p>

      <template v-if="tab === 'dilute'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="sd-stock">{{ t("tools.solution-dilution.stockConcLabel") }}</label>
            <input id="sd-stock" v-model="stockConc" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.solution-dilution.stockConcPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sd-target">{{ t("tools.solution-dilution.targetConcLabel") }}</label>
            <input id="sd-target" v-model="targetConc" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.solution-dilution.targetConcPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sd-volume">{{ t("tools.solution-dilution.targetVolumeLabel") }}</label>
            <input id="sd-volume" v-model="targetVolume" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.solution-dilution.targetVolumePlaceholder')" />
          </div>
        </div>
        <p class="hy-note">{{ t("tools.solution-dilution.unitNote") }}</p>
        <p v-if="dilution.error" id="sd-error" class="hy-error" role="alert">{{ dilution.error }}</p>
        <dl v-else-if="dilution.plan" id="sd-result" class="hy-kv sd-result">
          <dt>{{ t("tools.solution-dilution.stockVolumeLabel") }}</dt>
          <dd><span id="sd-stock-out" class="sd-num hy-code">{{ formatSci(dilution.plan.stockVolume, 6) }}</span> mL</dd>
          <dt>{{ t("tools.solution-dilution.diluentLabel") }}</dt>
          <dd><span id="sd-diluent-out" class="sd-num hy-code">{{ formatSci(dilution.plan.diluentVolume, 6) }}</span> mL</dd>
          <dt>{{ t("tools.solution-dilution.foldLabel") }}</dt>
          <dd><span id="sd-fold-out" class="hy-code">{{ formatSci(dilution.plan.fold, 6) }}</span> ×</dd>
        </dl>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="sd-molarity">{{ t("tools.solution-dilution.molarityLabel") }}</label>
            <input id="sd-molarity" v-model="molarity" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.solution-dilution.molarityPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sd-liters">{{ t("tools.solution-dilution.volumeLabel") }}</label>
            <input id="sd-liters" v-model="volumeL" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.solution-dilution.volumePlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="sd-mm">{{ t("tools.solution-dilution.molarMassLabel") }}</label>
            <input id="sd-mm" v-model="molarMass" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.solution-dilution.molarMassPlaceholder')" />
          </div>
        </div>
        <p class="hy-note">{{ t("tools.solution-dilution.massFormula") }}</p>
        <p v-if="mass.error" id="sd-mass-error" class="hy-error" role="alert">{{ mass.error }}</p>
        <dl v-else-if="mass.data" id="sd-mass-result" class="hy-kv sd-result">
          <dt>{{ t("tools.solution-dilution.massResultLabel") }}</dt>
          <dd>
            <span id="sd-mass-out" class="sd-num hy-code">{{ formatSci(mass.data.grams, 6) }}</span> g
            <span class="hy-note">（{{ formatSci(mass.data.mg, 6) }} mg）</span>
          </dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.solution-dilution.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.sd-result {
  margin-top: 10px;
  max-width: 560px;
}
.sd-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
