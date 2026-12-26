<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { CopyButton } from "@haoyang/ui";
import { countCodons, type CodonCountResult } from "@haoyang/science-tools";

const { t } = useI18n();

const BASES = ["T", "C", "A", "G"] as const;
const SAMPLE = "ATGGCCATTGTAATGGGCCGCTGAAAGGGTGCCCGATAG";
const sequence = ref(SAMPLE);

const result = computed<{ data: CodonCountResult | null; error: string }>(() => {
  try {
    return { data: countCodons(sequence.value), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "empty") return { data: null, error: t("tools.codon-count.empty") };
    if (code === "invalid") return { data: null, error: t("tools.codon-count.invalid") };
    return { data: null, error: t("tools.codon-count.tooShort") };
  }
});

/** 每个首碱基（列）× 次碱基（行）的 4 个第三碱基格。 */
function cellsFor(first: string, second: string) {
  return result.value.data?.entries.filter((entry) => entry.codon.startsWith(first + second)) ?? [];
}

const topText = computed(() => {
  const data = result.value.data;
  if (!data || data.top.length === 0) return "";
  return data.top.map((entry) => `${entry.codon} ×${entry.count}`).join("　");
});

const copyText = computed(() => {
  const data = result.value.data;
  if (!data) return "";
  return data.entries
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.codon}:${entry.count}`)
    .join(", ");
});

function loadSample(): void {
  sequence.value = SAMPLE;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.codon-count.name") }}</h2>
        <div class="hy-panel__actions">
          <button type="button" class="hy-btn hy-btn--ghost" @click="loadSample">{{ t("tools.codon-count.sample") }}</button>
          <CopyButton
            :text="copyText"
            :label="t('tools.codon-count.copy')"
            :copied-label="t('common.tool.actions.copied')"
            :failed-label="t('common.tool.actions.copyFailed')"
            :disabled="copyText === ''"
          />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.codon-count.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="codon-seq">{{ t("tools.codon-count.seqLabel") }}</label>
        <textarea
          id="codon-seq"
          v-model="sequence"
          class="hy-textarea hy-result--mono"
          rows="3"
          spellcheck="false"
          :placeholder="t('tools.codon-count.seqPlaceholder')"
        />
      </div>
      <p v-if="result.error" id="codon-error" class="hy-error" role="alert">{{ result.error }}</p>
      <template v-else-if="result.data">
        <dl class="hy-kv cc-summary">
          <dt>{{ t("tools.codon-count.totalLabel") }}</dt>
          <dd><span id="codon-total" class="cc-num">{{ result.data.totalCodons }}</span></dd>
          <dt>{{ t("tools.codon-count.uniqueLabel") }}</dt>
          <dd><span id="codon-unique" class="cc-num">{{ result.data.uniqueCodons }}</span></dd>
          <dt>{{ t("tools.codon-count.stopLabel") }}</dt>
          <dd><span id="codon-stop" class="cc-num">{{ result.data.stopCodons }}</span></dd>
          <dt>{{ t("tools.codon-count.trailingLabel") }}</dt>
          <dd><span id="codon-trailing" class="cc-num">{{ result.data.trailingBases }}</span></dd>
          <dt>{{ t("tools.codon-count.topLabel") }}</dt>
          <dd id="codon-top">{{ topText || "—" }}</dd>
        </dl>
        <p v-if="result.data.trailingBases > 0" id="codon-trailing-note" class="hy-note">
          {{ t("tools.codon-count.trailingNote", { n: result.data.trailingBases }) }}
        </p>
        <div id="codon-grid" class="cc-grid">
          <section v-for="first in BASES" :key="first" class="cc-col">
            <h3 class="cc-col-title">{{ first }}__</h3>
            <div v-for="second in BASES" :key="second" class="cc-row">
              <span class="cc-row-label">{{ first }}{{ second }}_</span>
              <div class="cc-cells">
                <div
                  v-for="cell in cellsFor(first, second)"
                  :key="cell.codon"
                  class="cc-cell"
                  :class="{ 'cc-cell--on': cell.count > 0, 'cc-cell--stop': cell.aminoAcid === '*' }"
                >
                  <code class="cc-codon">{{ cell.codon }}</code>
                  <span class="cc-count" :data-codon="cell.codon">{{ cell.count }}</span>
                  <span class="cc-aa" :title="t('tools.codon-count.aaTitle')">{{ cell.aminoAcid }}</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped>
.cc-summary {
  margin-top: 10px;
  max-width: 560px;
}
.cc-num {
  font-family: var(--hy-mono);
  font-size: 18px;
  font-weight: 700;
}
.cc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 12px;
  margin-top: 12px;
}
.cc-col {
  border: 1px solid var(--hy-border);
  border-radius: 10px;
  padding: 8px 10px;
  background: var(--hy-surface-2);
}
.cc-col-title {
  margin: 0 0 6px;
  font-family: var(--hy-mono);
  font-size: 13px;
  color: var(--hy-muted);
}
.cc-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 0;
}
.cc-row-label {
  width: 30px;
  font-family: var(--hy-mono);
  font-size: 11px;
  color: var(--hy-muted);
  flex: none;
}
.cc-cells {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  flex: 1;
  min-width: 0;
}
.cc-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 2px;
  border-radius: 6px;
  border: 1px solid transparent;
  opacity: 0.45;
}
.cc-cell--on {
  opacity: 1;
  background: var(--hy-surface);
  border-color: var(--hy-border);
}
.cc-cell--stop.cc-cell--on {
  border-color: var(--hy-danger);
}
.cc-codon {
  font-family: var(--hy-mono);
  font-size: 12px;
  line-height: 1.2;
}
.cc-count {
  font-family: var(--hy-mono);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
}
.cc-aa {
  font-size: 10px;
  color: var(--hy-muted);
  line-height: 1.1;
}
</style>
