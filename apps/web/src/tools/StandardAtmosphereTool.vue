<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { isaTroposphere } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const altitude = ref("5000");

const result = computed(() => {
  try {
    return { data: isaTroposphere(readNumber(altitude.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.standard-atmosphere.errRange") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.standard-atmosphere.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.standard-atmosphere.hint") }}</p>
      <div class="hy-field hy-field--plain isa-field">
        <label for="isa-alt">{{ t("tools.standard-atmosphere.altitudeLabel") }}</label>
        <input id="isa-alt" v-model="altitude" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.standard-atmosphere.altitudePlaceholder')" />
      </div>
      <p v-if="result.error" id="isa-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="isa-result" class="hy-kv isa-result">
        <dt>{{ t("tools.standard-atmosphere.tempLabel") }}</dt>
        <dd><span id="isa-temp" class="isa-num hy-code">{{ formatSci(result.data.temperatureC, 5) }}</span> ℃</dd>
        <dt>{{ t("tools.standard-atmosphere.tempKLabel") }}</dt>
        <dd><span id="isa-tempk" class="hy-code">{{ formatSci(result.data.temperatureK, 5) }}</span> K</dd>
        <dt>{{ t("tools.standard-atmosphere.pressureLabel") }}</dt>
        <dd><span id="isa-pressure" class="isa-num hy-code">{{ formatSci(result.data.pressurePa, 5) }}</span> Pa <span class="hy-note">（{{ formatSci(result.data.pressurePa / 1000, 4) }} kPa）</span></dd>
        <dt>{{ t("tools.standard-atmosphere.ratioLabel") }}</dt>
        <dd><span id="isa-ratio" class="hy-code">{{ formatSci(result.data.pressureRatio, 4) }}</span></dd>
        <dt>{{ t("tools.standard-atmosphere.densityLabel") }}</dt>
        <dd><span id="isa-density" class="hy-code">{{ formatSci(result.data.densityKgM3, 5) }}</span> kg/m³</dd>
        <dt>{{ t("tools.standard-atmosphere.soundLabel") }}</dt>
        <dd><span id="isa-sound" class="hy-code">{{ formatSci(result.data.soundSpeedMS, 5) }}</span> m/s</dd>
      </dl>
      <p class="hy-note">{{ t("tools.standard-atmosphere.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.isa-field {
  max-width: 320px;
}
.isa-result {
  margin-top: 10px;
  max-width: 560px;
}
.isa-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
