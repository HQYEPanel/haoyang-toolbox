<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { exponentialBiomass, growthFromTwoPoints } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"two" | "predict">("two");
const n0 = ref("1e6");
const n1 = ref("1.6e7");
const hours = ref("8");
const mu = ref("0.3466");
const predictHours = ref("6");

const twoPoint = computed(() => {
  try {
    return { data: growthFromTwoPoints(readNumber(n0.value), readNumber(n1.value), readNumber(hours.value)), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "noGrowth" ? t("tools.microbial-growth.errNoGrowth") : t("tools.microbial-growth.errInput") };
  }
});

function applyTwoPointMu(): void {
  if (!twoPoint.value.data) return;
  mu.value = String(Number(twoPoint.value.data.specificRate.toPrecision(6)));
}

const prediction = computed(() => {
  try {
    return { value: exponentialBiomass(readNumber(n0.value), readNumber(mu.value), readNumber(predictHours.value)), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return {
      value: Number.NaN,
      error: code === "toolarge" ? t("tools.microbial-growth.errTooLarge") : t("tools.microbial-growth.errInput"),
    };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.microbial-growth.title") }}</h2>
        <div class="hy-chips">
          <button
            id="mg-tab-two"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'two' }"
            @click="tab = 'two'"
          >
            {{ t("tools.microbial-growth.tabs.two") }}
          </button>
          <button
            id="mg-tab-predict"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'predict' }"
            @click="tab = 'predict'"
          >
            {{ t("tools.microbial-growth.tabs.predict") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.microbial-growth.hint") }}</p>

      <template v-if="tab === 'two'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="mg-n0">{{ t("tools.microbial-growth.n0Label") }}</label>
            <input id="mg-n0" v-model="n0" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.microbial-growth.n0Placeholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="mg-n1">{{ t("tools.microbial-growth.n1Label") }}</label>
            <input id="mg-n1" v-model="n1" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.microbial-growth.n1Placeholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="mg-dt">{{ t("tools.microbial-growth.hoursLabel") }}</label>
            <input id="mg-dt" v-model="hours" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.microbial-growth.hoursPlaceholder')" />
          </div>
        </div>
        <p v-if="twoPoint.error" id="mg-error" class="hy-error" role="alert">{{ twoPoint.error }}</p>
        <dl v-else-if="twoPoint.data" id="mg-result" class="hy-kv mg-result">
          <dt>{{ t("tools.microbial-growth.muLabel") }}</dt>
          <dd><span id="mg-mu" class="mg-num hy-code">{{ formatSci(twoPoint.data.specificRate, 5) }}</span> h⁻¹</dd>
          <dt>{{ t("tools.microbial-growth.genLabel") }}</dt>
          <dd><span id="mg-gen" class="hy-code">{{ formatSci(twoPoint.data.generations, 5) }}</span></dd>
          <dt>{{ t("tools.microbial-growth.tdLabel") }}</dt>
          <dd><span id="mg-td" class="mg-num hy-code">{{ formatSci(twoPoint.data.doublingTimeH, 5) }}</span> h</dd>
        </dl>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="mg-n0b">{{ t("tools.microbial-growth.n0Label") }}</label>
            <input id="mg-n0b" v-model="n0" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.microbial-growth.n0Placeholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="mg-mu-in">{{ t("tools.microbial-growth.muInputLabel") }}</label>
            <input id="mg-mu-in" v-model="mu" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.microbial-growth.muInputPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="mg-t">{{ t("tools.microbial-growth.predictHoursLabel") }}</label>
            <input id="mg-t" v-model="predictHours" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.microbial-growth.predictHoursPlaceholder')" />
          </div>
        </div>
        <button id="mg-use-mu" type="button" class="hy-btn hy-btn--ghost mg-use-mu" :disabled="!twoPoint.data" @click="applyTwoPointMu">
          {{ t("tools.microbial-growth.useMu") }}
        </button>
        <p v-if="prediction.error" id="mg-error" class="hy-error" role="alert">{{ prediction.error }}</p>
        <dl v-else id="mg-result" class="hy-kv mg-result">
          <dt>{{ t("tools.microbial-growth.predictLabel") }}</dt>
          <dd><span id="mg-nout" class="mg-num hy-code">{{ formatSci(prediction.value, 6) }}</span></dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.microbial-growth.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.mg-result {
  margin-top: 10px;
  max-width: 560px;
}
.mg-num {
  font-size: 18px;
  font-weight: 700;
}
.mg-use-mu {
  margin-top: 8px;
}
</style>
