<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { powerFromTorque, torqueFromPower } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const tab = ref<"torque" | "power">("torque");
const torqueIn = ref("100");
const speed = ref("1500");
const powerIn = ref("15");
const speed2 = ref("1450");

const torqueResult = computed(() => {
  try {
    return { data: powerFromTorque(readNumber(torqueIn.value), readNumber(speed.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.shaft-power.errInput") };
  }
});

const powerResult = computed(() => {
  try {
    return { data: torqueFromPower(readNumber(powerIn.value), readNumber(speed2.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.shaft-power.errInput") };
  }
});
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.shaft-power.title") }}</h2>
        <div class="hy-chips">
          <button id="shaft-tab-t2p" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'torque' }" @click="tab = 'torque'">
            {{ t("tools.shaft-power.tabs.fromTorque") }}
          </button>
          <button id="shaft-tab-p2t" type="button" class="hy-chip hy-chip--btn" :class="{ 'hy-chip--active': tab === 'power' }" @click="tab = 'power'">
            {{ t("tools.shaft-power.tabs.fromPower") }}
          </button>
        </div>
      </div>
      <p class="hy-note">{{ t("tools.shaft-power.hint") }}</p>

      <template v-if="tab === 'torque'">
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="shaft-t">{{ t("tools.shaft-power.torqueLabel") }}</label>
            <input id="shaft-t" v-model="torqueIn" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.shaft-power.torquePlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="shaft-n">{{ t("tools.shaft-power.speedLabel") }}</label>
            <input id="shaft-n" v-model="speed" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.shaft-power.speedPlaceholder')" />
          </div>
        </div>
        <p v-if="torqueResult.error" id="shaft-error" class="hy-error" role="alert">{{ torqueResult.error }}</p>
        <dl v-else-if="torqueResult.data" id="shaft-result" class="hy-kv shaft-result">
          <dt>{{ t("tools.shaft-power.powerKwLabel") }}</dt>
          <dd><span id="shaft-p" class="shaft-num hy-code">{{ formatSci(torqueResult.data.powerKw, 5) }}</span> kW</dd>
          <dt>{{ t("tools.shaft-power.powerHpLabel") }}</dt>
          <dd><span id="shaft-hp" class="hy-code">{{ formatSci(torqueResult.data.powerHp, 5) }}</span> hp</dd>
        </dl>
      </template>

      <template v-else>
        <div class="hy-form-row">
          <div class="hy-field hy-field--plain">
            <label for="shaft-p-in">{{ t("tools.shaft-power.powerInLabel") }}</label>
            <input id="shaft-p-in" v-model="powerIn" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.shaft-power.powerInPlaceholder')" />
          </div>
          <div class="hy-field hy-field--plain">
            <label for="shaft-n2">{{ t("tools.shaft-power.speedLabel") }}</label>
            <input id="shaft-n2" v-model="speed2" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.shaft-power.speedPlaceholder')" />
          </div>
        </div>
        <p v-if="powerResult.error" id="shaft-error" class="hy-error" role="alert">{{ powerResult.error }}</p>
        <dl v-else-if="powerResult.data" id="shaft-result" class="hy-kv shaft-result">
          <dt>{{ t("tools.shaft-power.torqueOutLabel") }}</dt>
          <dd><span id="shaft-t-out" class="shaft-num hy-code">{{ formatSci(powerResult.data.torqueNm, 5) }}</span> N·m</dd>
        </dl>
      </template>

      <p class="hy-note">{{ t("tools.shaft-power.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.shaft-result {
  margin-top: 10px;
  max-width: 560px;
}
.shaft-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
