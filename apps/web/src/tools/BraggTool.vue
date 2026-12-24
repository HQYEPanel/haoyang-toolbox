<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { braggAngle, braggSpacing } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"angle" | "spacing">("angle");
const wavelength = ref("1.5406");
const order = ref("1");
const dSpacing = ref("3.1356");
const thetaIn = ref("14.22");

const angleResult = computed(() => {
  try {
    return { data: braggAngle(readNumber(order.value), readNumber(wavelength.value), readNumber(dSpacing.value)), error: "" };
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    return { data: null, error: code === "norange" ? t("tools.bragg.errRange") : t("tools.bragg.errInput") };
  }
});

const spacingResult = computed(() => {
  try {
    return { value: braggSpacing(readNumber(order.value), readNumber(wavelength.value), readNumber(thetaIn.value)), error: "" };
  } catch {
    return { value: Number.NaN, error: t("tools.bragg.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.bragg.title") }}</h2>
        <div class="hy-chips">
          <button
            id="bragg-tab-angle"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'angle' }"
            @click="tab = 'angle'"
          >
            {{ t("tools.bragg.tabs.angle") }}
          </button>
          <button
            id="bragg-tab-spacing"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'spacing' }"
            @click="tab = 'spacing'"
          >
            {{ t("tools.bragg.tabs.spacing") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.bragg.hint") }}</p>

      <div class="hy-form-row">
        <div v-if="tab === 'angle'" class="hy-field hy-field--plain">
          <label for="bragg-d">{{ t("tools.bragg.dLabel") }}</label>
          <input id="bragg-d" v-model="dSpacing" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.bragg.dPlaceholder')" />
        </div>
        <div v-else class="hy-field hy-field--plain">
          <label for="bragg-theta-in">{{ t("tools.bragg.thetaLabel") }}</label>
          <input id="bragg-theta-in" v-model="thetaIn" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.bragg.thetaPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bragg-lambda">{{ t("tools.bragg.lambdaLabel") }}</label>
          <input id="bragg-lambda" v-model="wavelength" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.bragg.lambdaPlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bragg-n">{{ t("tools.bragg.orderLabel") }}</label>
          <input id="bragg-n" v-model="order" class="hy-input hy-result--mono" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" :placeholder="t('tools.bragg.orderPlaceholder')" />
        </div>
      </div>

      <template v-if="tab === 'angle'">
        <p v-if="angleResult.error" id="bragg-error" class="hy-error" role="alert">{{ angleResult.error }}</p>
        <dl v-else-if="angleResult.data" id="bragg-result" class="hy-kv bragg-result">
          <dt>{{ t("tools.bragg.thetaOutLabel") }}</dt>
          <dd><span id="bragg-theta" class="bragg-num hy-code">{{ formatSci(angleResult.data.thetaDeg, 5) }}</span> °</dd>
          <dt>{{ t("tools.bragg.twoThetaOutLabel") }}</dt>
          <dd><span id="bragg-two-theta" class="bragg-num hy-code">{{ formatSci(angleResult.data.twoThetaDeg, 5) }}</span> °</dd>
          <dt>{{ t("tools.bragg.maxOrderLabel") }}</dt>
          <dd><span id="bragg-max-order" class="hy-code">{{ angleResult.data.maxOrder }}</span></dd>
        </dl>
      </template>
      <template v-else>
        <p v-if="spacingResult.error" id="bragg-error" class="hy-error" role="alert">{{ spacingResult.error }}</p>
        <dl v-else id="bragg-result" class="hy-kv bragg-result">
          <dt>{{ t("tools.bragg.spacingOutLabel") }}</dt>
          <dd><span id="bragg-d-out" class="bragg-num hy-code">{{ formatSci(spacingResult.value, 5) }}</span> Å</dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.bragg.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.bragg-result {
  margin-top: 10px;
  max-width: 560px;
}
.bragg-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
