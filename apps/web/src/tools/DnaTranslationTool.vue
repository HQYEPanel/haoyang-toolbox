<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { dnaFrames, normalizeSequence } from "@haoyang/science-tools";
import { formatSci } from "./scienceFormat";

const { t } = useI18n();

const SAMPLE = "ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG";
const input = ref(SAMPLE);

function loadSample(): void {
  input.value = SAMPLE;
}

function clearAll(): void {
  input.value = "";
}

const result = computed(() => {
  const raw = input.value;
  if (!raw.replace(/[\s\d]/g, "")) return { data: null, error: "" };
  try {
    const normalized = normalizeSequence(raw);
    const frames = dnaFrames(normalized);
    let gc = 0;
    for (const ch of normalized) if (ch === "G" || ch === "C") gc += 1;
    return { data: { frames, gcPercent: normalized.length ? (gc / normalized.length) * 100 : 0 }, error: "" };
  } catch {
    return { data: null, error: t("tools.dna-translation.errInvalid") };
  }
});

const rows = computed(() => {
  const frames = result.value.data?.frames;
  if (!frames) return [];
  const forward = frames.forward.map((protein, index) => ({ label: `+${index + 1}`, protein, chain: "forward" as const }));
  const reverse = frames.reverse.map((protein, index) => ({ label: `−${index + 1}`, protein, chain: "reverse" as const }));
  return [...forward, ...reverse];
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.dna-translation.title") }}</h2>
        <div class="hy-panel__actions">
          <button id="dna-sample" type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("common.tool.actions.sample") }}</button>
          <button id="dna-clear" type="button" class="hy-btn hy-btn--ghost" @click="clearAll">{{ t("common.tool.actions.clear") }}</button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.dna-translation.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="dna-seq">{{ t("tools.dna-translation.seqLabel") }}</label>
        <textarea id="dna-seq" v-model="input" class="hy-textarea hy-result--mono" rows="5" spellcheck="false" :placeholder="t('tools.dna-translation.seqPlaceholder')" />
      </div>

      <template v-if="result.error">
        <p id="dna-error" class="hy-error" role="alert">{{ result.error }}</p>
      </template>
      <template v-else-if="result.data">
        <p id="dna-summary" class="hy-note">
          {{ t("tools.dna-translation.summaryLabel") }} {{ result.data.frames.sequence.length }} bp · {{ t("tools.dna-translation.gcLabel") }}
          {{ formatSci(result.data.gcPercent, 4) }}%
        </p>
        <div class="hy-field hy-field--plain">
          <label for="dna-revcomp">{{ t("tools.dna-translation.revCompLabel") }}</label>
          <textarea id="dna-revcomp" class="hy-textarea hy-result--mono" rows="2" readonly spellcheck="false" :value="result.data.frames.revComp" />
        </div>
        <h3 class="dna-sub">{{ t("tools.dna-translation.framesTitle") }}</h3>
        <div class="dna-table-wrap">
          <table id="dna-frames" class="hy-table">
            <thead>
              <tr>
                <th scope="col">{{ t("tools.dna-translation.colFrame") }}</th>
                <th scope="col">{{ t("tools.dna-translation.colProtein") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.label">
                <td class="hy-code dna-frame-label">{{ row.label }}</td>
                <td :id="`dna-frame-${row.chain}-${row.label.slice(1)}`" class="hy-code dna-protein">{{ row.protein }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <p v-else id="dna-empty" class="hy-note">{{ t("tools.dna-translation.empty") }}</p>

      <p class="hy-note">{{ t("tools.dna-translation.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.dna-sub {
  margin: 12px 0 6px;
  font-size: 15px;
}
.dna-table-wrap {
  overflow: auto;
  max-height: 420px;
}
.dna-frame-label {
  white-space: nowrap;
  font-weight: 700;
  width: 70px;
}
.dna-protein {
  word-break: break-all;
  letter-spacing: 0.04em;
}
</style>
