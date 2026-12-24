<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { clearanceFromHalfLife, eliminationParams } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"clear" | "half">("clear");
const clearance = ref("5");
const volume = ref("50");
const halfLife = ref("8");

const clearResult = computed(() => {
  try {
    return { data: eliminationParams(readNumber(clearance.value), readNumber(volume.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.pk-half-life.errInput") };
  }
});

const halfResult = computed(() => {
  try {
    return { data: clearanceFromHalfLife(readNumber(halfLife.value), readNumber(volume.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.pk-half-life.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.pk-half-life.title") }}</h2>
        <div class="hy-chips">
          <button
            id="pk-tab-clear"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'clear' }"
            @click="tab = 'clear'"
          >
            {{ t("tools.pk-half-life.tabs.clear") }}
          </button>
          <button
            id="pk-tab-half"
            type="button"
            class="hy-chip hy-chip--btn"
            :class="{ 'hy-chip--active': tab === 'half' }"
            @click="tab = 'half'"
          >
            {{ t("tools.pk-half-life.tabs.half") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.pk-half-life.hint") }}</p>
      <div class="hy-form-row">
        <div v-if="tab === 'clear'" class="hy-field hy-field--plain">
          <label for="pk-cl">{{ t("tools.pk-half-life.clearanceLabel") }}</label>
          <input id="pk-cl" v-model="clearance" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pk-half-life.clearancePlaceholder')" />
        </div>
        <div v-else class="hy-field hy-field--plain">
          <label for="pk-t12-in">{{ t("tools.pk-half-life.halfLifeLabel") }}</label>
          <input id="pk-t12-in" v-model="halfLife" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pk-half-life.halfLifePlaceholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="pk-vd">{{ t("tools.pk-half-life.volumeLabel") }}</label>
          <input id="pk-vd" v-model="volume" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.pk-half-life.volumePlaceholder')" />
        </div>
      </div>

      <template v-if="tab === 'clear'">
        <p v-if="clearResult.error" id="pk-error" class="hy-error" role="alert">{{ clearResult.error }}</p>
        <dl v-else-if="clearResult.data" id="pk-result" class="hy-kv pk-result">
          <dt>{{ t("tools.pk-half-life.rateLabel") }}</dt>
          <dd><span id="pk-k" class="pk-num hy-code">{{ formatSci(clearResult.data.rateConstant, 5) }}</span> h⁻¹</dd>
          <dt>{{ t("tools.pk-half-life.halfLabel") }}</dt>
          <dd><span id="pk-half" class="pk-num hy-code">{{ formatSci(clearResult.data.halfLifeH, 5) }}</span> h</dd>
        </dl>
      </template>
      <template v-else>
        <p v-if="halfResult.error" id="pk-error" class="hy-error" role="alert">{{ halfResult.error }}</p>
        <dl v-else-if="halfResult.data" id="pk-result" class="hy-kv pk-result">
          <dt>{{ t("tools.pk-half-life.rateLabel") }}</dt>
          <dd><span id="pk-k-out" class="pk-num hy-code">{{ formatSci(halfResult.data.rateConstant, 5) }}</span> h⁻¹</dd>
          <dt>{{ t("tools.pk-half-life.clearanceOutLabel") }}</dt>
          <dd><span id="pk-cl-out" class="pk-num hy-code">{{ formatSci(halfResult.data.clearanceLPerH, 5) }}</span> L/h</dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.pk-half-life.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.pk-result {
  margin-top: 10px;
  max-width: 560px;
}
.pk-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
