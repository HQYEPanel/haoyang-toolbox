<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { normalCdf, normalPdf, normalQuantile, standardNormalQuantile } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"cdf" | "quantile">("cdf");
const mean = ref("0");
const sd = ref("1");
const x = ref("1.96");
const p = ref("0.975");

const cdfResult = computed(() => {
  try {
    const m = readNumber(mean.value);
    const s = readNumber(sd.value);
    const value = readNumber(x.value);
    if (!Number.isFinite(value)) return { data: null, error: t("tools.normal-distribution.errInput") };
    const z = (value - m) / s;
    const cdf = normalCdf(value, m, s);
    return { data: { z, cdf, tail: 1 - cdf, pdf: normalPdf(value, m, s) }, error: "" };
  } catch {
    return { data: null, error: t("tools.normal-distribution.errInput") };
  }
});

const quantileResult = computed(() => {
  try {
    const m = readNumber(mean.value);
    const s = readNumber(sd.value);
    const prob = readNumber(p.value);
    if (!Number.isFinite(prob)) return { data: null, error: t("tools.normal-distribution.errInput") };
    const value = normalQuantile(prob, m, s);
    return { data: { value, z: standardNormalQuantile(prob) }, error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "prob" ? t("tools.normal-distribution.errProb") : t("tools.normal-distribution.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.normal-distribution.title") }}</h2>
        <div class="hy-chips">
          <button
            id="nd-tab-cdf"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'cdf' }"
            @click="tab = 'cdf'"
          >
            {{ t("tools.normal-distribution.tabs.cdf") }}
          </button>
          <button
            id="nd-tab-q"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'quantile' }"
            @click="tab = 'quantile'"
          >
            {{ t("tools.normal-distribution.tabs.quantile") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.normal-distribution.hint") }}</p>

      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="nd-mean">{{ t("tools.normal-distribution.meanLabel") }}</label>
          <input id="nd-mean" v-model="mean" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.normal-distribution.meanPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="nd-sd">{{ t("tools.normal-distribution.sdLabel") }}</label>
          <input id="nd-sd" v-model="sd" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.normal-distribution.sdPlaceholder')" />
        </div>
        <div v-if="tab === 'cdf'" class="hy-field hy-field--plain">
          <label for="nd-x">{{ t("tools.normal-distribution.xLabel") }}</label>
          <input id="nd-x" v-model="x" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.normal-distribution.xPlaceholder')" />
        </div>
        <div v-else class="hy-field hy-field--plain">
          <label for="nd-p">{{ t("tools.normal-distribution.pLabel") }}</label>
          <input id="nd-p" v-model="p" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.normal-distribution.pPlaceholder')" />
        </div>
      </div>

      <template v-if="tab === 'cdf'">
        <p v-if="cdfResult.error" id="nd-error" class="hy-error" role="alert">{{ cdfResult.error }}</p>
        <dl v-else-if="cdfResult.data" id="nd-result" class="hy-kv nd-result">
          <dt>{{ t("tools.normal-distribution.zLabel") }}</dt>
          <dd><span id="nd-z" class="hy-code">{{ formatSci(cdfResult.data.z, 6) }}</span></dd>
          <dt>{{ t("tools.normal-distribution.cdfLabel") }}</dt>
          <dd><span id="nd-cdf" class="nd-num hy-code">{{ formatSci(cdfResult.data.cdf, 7) }}</span></dd>
          <dt>{{ t("tools.normal-distribution.tailLabel") }}</dt>
          <dd><span id="nd-tail" class="hy-code">{{ formatSci(cdfResult.data.tail, 7) }}</span></dd>
          <dt>{{ t("tools.normal-distribution.pdfLabel") }}</dt>
          <dd><span id="nd-pdf" class="hy-code">{{ formatSci(cdfResult.data.pdf, 6) }}</span></dd>
        </dl>
      </template>
      <template v-else>
        <p v-if="quantileResult.error" id="nd-error" class="hy-error" role="alert">{{ quantileResult.error }}</p>
        <dl v-else-if="quantileResult.data" id="nd-result" class="hy-kv nd-result">
          <dt>{{ t("tools.normal-distribution.zqLabel") }}</dt>
          <dd><span id="nd-zq" class="hy-code">{{ formatSci(quantileResult.data.z, 6) }}</span></dd>
          <dt>{{ t("tools.normal-distribution.quantileLabel") }}</dt>
          <dd><span id="nd-q" class="nd-num hy-code">{{ formatSci(quantileResult.data.value, 7) }}</span></dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.normal-distribution.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.nd-result {
  margin-top: 10px;
  max-width: 560px;
}
.nd-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
