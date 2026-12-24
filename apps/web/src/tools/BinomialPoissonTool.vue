<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { binomialProbability, poissonProbability } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"binomial" | "poisson">("binomial");
const trials = ref("10");
const successes = ref("3");
const probability = ref("0.3");
const lambda = ref("2");
const poissonK = ref("3");

const binomial = computed(() => {
  try {
    return { data: binomialProbability(readNumber(trials.value), readNumber(successes.value), readNumber(probability.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.binomial-poisson.errInput") };
  }
});

const poisson = computed(() => {
  try {
    return { data: poissonProbability(readNumber(lambda.value), readNumber(poissonK.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.binomial-poisson.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.binomial-poisson.title") }}</h2>
        <div class="hy-chips">
          <button id="bp-tab-bin" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'binomial' }" @click="tab = 'binomial'">
            {{ t("tools.binomial-poisson.tabs.binomial") }}
          </button>
          <button id="bp-tab-pois" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'poisson' }" @click="tab = 'poisson'">
            {{ t("tools.binomial-poisson.tabs.poisson") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.binomial-poisson.hint") }}</p>

      <template v-if="tab === 'binomial'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="bp-n">{{ t("tools.binomial-poisson.trialsLabel") }}</label>
            <input id="bp-n" v-model="trials" class="hy-input hy-result--mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :placeholder="t('tools.binomial-poisson.trialsPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="bp-k">{{ t("tools.binomial-poisson.successLabel") }}</label>
            <input id="bp-k" v-model="successes" class="hy-input hy-result--mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :placeholder="t('tools.binomial-poisson.successPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="bp-p">{{ t("tools.binomial-poisson.probLabel") }}</label>
            <input id="bp-p" v-model="probability" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.binomial-poisson.probPlaceholder')" />
          </div>
        </div>
        <p v-if="binomial.error" id="bp-error" class="hy-error" role="alert">{{ binomial.error }}</p>
        <dl v-else-if="binomial.data" id="bp-result" class="hy-kv bp-result">
          <dt>{{ t("tools.binomial-poisson.pmfLabel") }}</dt>
          <dd><span id="bp-pmf" class="bp-num hy-code">{{ formatSci(binomial.data.pmf, 6) }}</span></dd>
          <dt>{{ t("tools.binomial-poisson.cdfLabel") }}</dt>
          <dd><span id="bp-cdf" class="bp-num hy-code">{{ formatSci(binomial.data.cdf, 6) }}</span></dd>
          <dt>{{ t("tools.binomial-poisson.meanLabel") }}</dt>
          <dd><span id="bp-mean" class="hy-code">{{ formatSci(binomial.data.mean, 6) }}</span></dd>
          <dt>{{ t("tools.binomial-poisson.varLabel") }}</dt>
          <dd><span id="bp-var" class="hy-code">{{ formatSci(binomial.data.variance, 6) }}</span></dd>
        </dl>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="bp-lambda">{{ t("tools.binomial-poisson.lambdaLabel") }}</label>
            <input id="bp-lambda" v-model="lambda" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.binomial-poisson.lambdaPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="bp-k2">{{ t("tools.binomial-poisson.poissonKLabel") }}</label>
            <input id="bp-k2" v-model="poissonK" class="hy-input hy-result--mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :placeholder="t('tools.binomial-poisson.poissonKPlaceholder')" />
          </div>
        </div>
        <p v-if="poisson.error" id="bp-error" class="hy-error" role="alert">{{ poisson.error }}</p>
        <dl v-else-if="poisson.data" id="bp-result" class="hy-kv bp-result">
          <dt>{{ t("tools.binomial-poisson.pmfLabel") }}</dt>
          <dd><span id="bp-pmf2" class="bp-num hy-code">{{ formatSci(poisson.data.pmf, 6) }}</span></dd>
          <dt>{{ t("tools.binomial-poisson.cdfLabel") }}</dt>
          <dd><span id="bp-cdf2" class="bp-num hy-code">{{ formatSci(poisson.data.cdf, 6) }}</span></dd>
          <dt>{{ t("tools.binomial-poisson.meanLabel") }}</dt>
          <dd><span id="bp-mean2" class="hy-code">{{ formatSci(poisson.data.mean, 6) }}</span></dd>
          <dt>{{ t("tools.binomial-poisson.varLabel") }}</dt>
          <dd><span id="bp-var2" class="hy-code">{{ formatSci(poisson.data.variance, 6) }}</span></dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.binomial-poisson.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.bp-result {
  margin-top: 10px;
  max-width: 560px;
}
.bp-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
