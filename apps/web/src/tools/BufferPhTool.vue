<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { bufferPh, bufferRatio, hydrogenFromPh, phFromHydrogen } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"buffer" | "phToH" | "hToPh">("buffer");
const pKa = ref("4.76");
const baseConc = ref("0.05");
const acidConc = ref("0.1");
const phIn = ref("7");
const hydrogenIn = ref("1e-7");

const bufferResult = computed(() => {
  try {
    const ph = bufferPh(readNumber(pKa.value), readNumber(baseConc.value), readNumber(acidConc.value));
    return { data: { ph, ratio: bufferRatio(ph, readNumber(pKa.value)) }, error: "" };
  } catch {
    return { data: null, error: t("tools.buffer-ph.errInput") };
  }
});

const phToH = computed(() => {
  try {
    return { value: hydrogenFromPh(readNumber(phIn.value)), error: "" };
  } catch {
    return { value: Number.NaN, error: t("tools.buffer-ph.errInput") };
  }
});

const hToPh = computed(() => {
  try {
    return { value: phFromHydrogen(readNumber(hydrogenIn.value)), error: "" };
  } catch {
    return { value: Number.NaN, error: t("tools.buffer-ph.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.buffer-ph.title") }}</h2>
        <div class="hy-chips">
          <button id="buf-tab-buffer" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'buffer' }" @click="tab = 'buffer'">
            {{ t("tools.buffer-ph.tabs.buffer") }}
          </button>
          <button id="buf-tab-p2h" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'phToH' }" @click="tab = 'phToH'">
            {{ t("tools.buffer-ph.tabs.phToH") }}
          </button>
          <button id="buf-tab-h2p" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'hToPh' }" @click="tab = 'hToPh'">
            {{ t("tools.buffer-ph.tabs.hToPh") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.buffer-ph.hint") }}</p>

      <template v-if="tab === 'buffer'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="buf-pka">{{ t("tools.buffer-ph.pkaLabel") }}</label>
            <input id="buf-pka" v-model="pKa" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buffer-ph.pkaPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="buf-base">{{ t("tools.buffer-ph.baseLabel") }}</label>
            <input id="buf-base" v-model="baseConc" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buffer-ph.basePlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="buf-acid">{{ t("tools.buffer-ph.acidLabel") }}</label>
            <input id="buf-acid" v-model="acidConc" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buffer-ph.acidPlaceholder')" />
          </div>
        </div>
        <p v-if="bufferResult.error" id="buf-error" class="hy-error" role="alert">{{ bufferResult.error }}</p>
        <dl v-else-if="bufferResult.data" id="buf-result" class="hy-kv buf-result">
          <dt>{{ t("tools.buffer-ph.phOutLabel") }}</dt>
          <dd><span id="buf-ph-out" class="buf-num hy-code">{{ formatSci(bufferResult.data.ph, 6) }}</span></dd>
          <dt>{{ t("tools.buffer-ph.ratioOutLabel") }}</dt>
          <dd><span id="buf-ratio-out" class="hy-code">{{ formatSci(bufferResult.data.ratio, 5) }}</span></dd>
        </dl>
      </template>

      <template v-else-if="tab === 'phToH'">
        <div class="hy-field hy-field--plain buf-single">
          <label for="buf-ph-in">{{ t("tools.buffer-ph.phLabel") }}</label>
          <input id="buf-ph-in" v-model="phIn" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buffer-ph.phPlaceholder')" />
        </div>
        <p v-if="phToH.error" id="buf-error" class="hy-error" role="alert">{{ phToH.error }}</p>
        <dl v-else id="buf-result" class="hy-kv buf-result">
          <dt>{{ t("tools.buffer-ph.hOutLabel") }}</dt>
          <dd><span id="buf-h-out" class="buf-num hy-code">{{ formatSci(phToH.value, 6) }}</span> mol/L</dd>
        </dl>
      </template>

      <template v-else>
        <div class="hy-field hy-field--plain buf-single">
          <label for="buf-h-in">{{ t("tools.buffer-ph.hLabel") }}</label>
          <input id="buf-h-in" v-model="hydrogenIn" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.buffer-ph.hPlaceholder')" />
        </div>
        <p v-if="hToPh.error" id="buf-error" class="hy-error" role="alert">{{ hToPh.error }}</p>
        <dl v-else id="buf-result" class="hy-kv buf-result">
          <dt>{{ t("tools.buffer-ph.phFromHLabel") }}</dt>
          <dd><span id="buf-ph-from-h" class="buf-num hy-code">{{ formatSci(hToPh.value, 6) }}</span></dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.buffer-ph.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.buf-result {
  margin-top: 10px;
  max-width: 560px;
}
.buf-single {
  max-width: 320px;
}
.buf-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
