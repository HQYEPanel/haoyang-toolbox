<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { analyzeOligo, molesFromMass } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const sequence = ref("AAATTTGGGCCC");
const massNg = ref("36.4544");

const stats = computed(() => {
  if (!sequence.value.replace(/[\s\d]/g, "")) return { data: null, error: "" };
  try {
    return { data: analyzeOligo(sequence.value), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "empty" ? t("tools.oligo-tm.errEmpty") : t("tools.oligo-tm.errInput") };
  }
});

const moles = computed(() => {
  const mw = stats.value.data?.molecularWeight;
  if (!mw) return { data: null, error: "" };
  try {
    return { data: molesFromMass(readNumber(massNg.value), mw), error: "" };
  } catch {
    return { data: null, error: t("tools.oligo-tm.errMass") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.oligo-tm.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.oligo-tm.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="oligo-seq">{{ t("tools.oligo-tm.seqLabel") }}</label>
        <input id="oligo-seq" v-model="sequence" class="hy-input hy-result--mono" type="text" autocomplete="off" spellcheck="false" :placeholder="t('tools.oligo-tm.seqPlaceholder')" />
      </div>

      <template v-if="stats.error">
        <p id="oligo-error" class="hy-error" role="alert">{{ stats.error }}</p>
      </template>
      <template v-else-if="stats.data">
        <dl id="oligo-result" class="hy-kv oligo-result">
          <dt>{{ t("tools.oligo-tm.lengthLabel") }}</dt>
          <dd><span id="oligo-len" class="hy-code">{{ stats.data.length }}</span> nt</dd>
          <dt>{{ t("tools.oligo-tm.gcLabel") }}</dt>
          <dd><span id="oligo-gc" class="oligo-num hy-code">{{ formatSci(stats.data.gcPercent, 4) }}</span> %</dd>
          <dt>{{ t("tools.oligo-tm.tmLabel") }}</dt>
          <dd><span id="oligo-tm" class="oligo-num hy-code">{{ formatSci(stats.data.tmWallace, 5) }}</span> ℃</dd>
          <dt>{{ t("tools.oligo-tm.mwLabel") }}</dt>
          <dd><span id="oligo-mw" class="oligo-num hy-code">{{ formatSci(stats.data.molecularWeight, 6) }}</span> Da</dd>
        </dl>

        <div class="hy-form-row oligo-mass-row">
          <div class="hy-field hy-field--plain">
            <label for="oligo-mass">{{ t("tools.oligo-tm.massLabel") }}</label>
            <input id="oligo-mass" v-model="massNg" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.oligo-tm.massPlaceholder')" />
          </div>
        </div>
        <p v-if="moles.error" id="oligo-mass-error" class="hy-error" role="alert">{{ moles.error }}</p>
        <dl v-else-if="moles.data" class="hy-kv oligo-result">
          <dt>{{ t("tools.oligo-tm.molesLabel") }}</dt>
          <dd>
            <span id="oligo-nmol" class="oligo-num hy-code">{{ formatSci(moles.data.nmol, 5) }}</span> nmol
            <span class="hy-note">（{{ formatSci(moles.data.pmol, 5) }} pmol）</span>
          </dd>
        </dl>
      </template>
      <p v-else id="oligo-empty" class="hy-note">{{ t("tools.oligo-tm.errEmpty") }}</p>

      <p class="hy-note">{{ t("tools.oligo-tm.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.oligo-result {
  margin-top: 10px;
  max-width: 560px;
}
.oligo-mass-row {
  margin-top: 10px;
  max-width: 560px;
}
.oligo-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
