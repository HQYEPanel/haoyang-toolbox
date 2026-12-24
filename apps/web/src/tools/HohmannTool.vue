<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ORBITAL_BODIES, hohmannTransfer, type OrbitalBodyKey } from "@haoyang/science-tools";
import { formatSci, readNumber } from "./scienceFormat";

const { t } = useI18n();

const bodyKey = ref<OrbitalBodyKey>("earth");
const r1 = ref("7000");
const r2 = ref("42164");

const result = computed(() => {
  const body = ORBITAL_BODIES.find((item) => item.key === bodyKey.value);
  if (!body) return { data: null, error: t("tools.hohmann.errInput") };
  try {
    return { data: hohmannTransfer(body.mu, readNumber(r1.value), readNumber(r2.value)), error: "" };
  } catch {
    return { data: null, error: t("tools.hohmann.errInput") };
  }
});

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${formatSci(seconds, 5)} s`;
  if (seconds < 3600) return `${formatSci(seconds / 60, 5)} min`;
  if (seconds < 86400) return `${formatSci(seconds / 3600, 5)} h`;
  return `${formatSci(seconds / 86400, 5)} d`;
}
</script>

<template>
  <div class="tool-stack">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("tools.hohmann.title") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.hohmann.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="hoh-body">{{ t("tools.hohmann.bodyLabel") }}</label>
          <select id="hoh-body" v-model="bodyKey" class="hy-select">
            <option v-for="body in ORBITAL_BODIES" :key="body.key" :value="body.key">
              {{ t(`tools.hohmann.bodies.${body.key}`) }}
            </option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hoh-r1">{{ t("tools.hohmann.r1Label") }}</label>
          <input id="hoh-r1" v-model="r1" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.hohmann.r1Placeholder')" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="hoh-r2">{{ t("tools.hohmann.r2Label") }}</label>
          <input id="hoh-r2" v-model="r2" class="hy-input hy-result--mono" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" :placeholder="t('tools.hohmann.r2Placeholder')" />
        </div>
      </div>
      <p class="hy-note">{{ t("tools.hohmann.radiusHint") }}</p>
      <p v-if="result.error" id="hoh-error" class="hy-error" role="alert">{{ result.error }}</p>
      <dl v-else-if="result.data" id="hoh-result" class="hy-kv hoh-result">
        <dt>{{ t("tools.hohmann.dv1Label") }}</dt>
        <dd><span id="hoh-dv1" class="hoh-num hy-code">{{ formatSci(result.data.dv1, 5) }}</span> km/s</dd>
        <dt>{{ t("tools.hohmann.dv2Label") }}</dt>
        <dd><span id="hoh-dv2" class="hoh-num hy-code">{{ formatSci(result.data.dv2, 5) }}</span> km/s</dd>
        <dt>{{ t("tools.hohmann.totalDvLabel") }}</dt>
        <dd><span id="hoh-dv-total" class="hoh-num hy-code">{{ formatSci(result.data.totalDv, 5) }}</span> km/s</dd>
        <dt>{{ t("tools.hohmann.timeLabel") }}</dt>
        <dd><span id="hoh-time" class="hy-code">{{ formatDuration(result.data.transferTimeS) }}</span></dd>
        <dt>{{ t("tools.hohmann.v1Label") }}</dt>
        <dd><span id="hoh-v1" class="hy-code">{{ formatSci(result.data.circularStartSpeed, 5) }}</span> km/s</dd>
        <dt>{{ t("tools.hohmann.v2Label") }}</dt>
        <dd><span id="hoh-v2" class="hy-code">{{ formatSci(result.data.circularEndSpeed, 5) }}</span> km/s</dd>
        <dt>{{ t("tools.hohmann.vpLabel") }}</dt>
        <dd><span id="hoh-vp" class="hy-code">{{ formatSci(result.data.transferStartSpeed, 5) }}</span> km/s</dd>
        <dt>{{ t("tools.hohmann.vaLabel") }}</dt>
        <dd><span id="hoh-va" class="hy-code">{{ formatSci(result.data.transferEndSpeed, 5) }}</span> km/s</dd>
      </dl>
      <p class="hy-note">{{ t("tools.hohmann.note") }}</p>
    </section>
  </div>
</template>

<style scoped>
.hoh-result {
  margin-top: 10px;
  max-width: 560px;
}
.hoh-num {
  font-size: 18px;
  font-weight: 700;
}
</style>
