<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { calcPace, parsePace, type PaceKnown } from "@haoyang/life-tools";

const { t } = useI18n();

const KNOWN: { value: PaceKnown; labelKey: string }[] = [
  { value: "pace", labelKey: "tools.pace.needPace" },
  { value: "time", labelKey: "tools.pace.needTime" },
  { value: "distance", labelKey: "tools.pace.needDistance" },
];

const known = ref<PaceKnown>("pace");
const distance = ref("10");
const time = ref("50");
const pace = ref("5:00");

const result = computed(() => {
  try {
    const paceMin = known.value === "pace" ? 0 : parsePace(pace.value);
    const value = calcPace({
      distance: Number(distance.value),
      timeMin: Number(time.value),
      paceMin,
      known: known.value,
    });
    return {
      ok: true as const,
      distance: value.distance.toFixed(2),
      timeMin: value.timeMin.toFixed(1),
      paceText: value.paceText,
    };
  } catch {
    return { ok: false as const, error: t("tools.pace.invalid") };
  }
});

</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.pace.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="pace-known">{{ t("tools.pace.known") }}</label>
        <select id="pace-known" v-model="known" class="hy-select">
          <option v-for="item in KNOWN" :key="item.value" :value="item.value">{{ t(item.labelKey) }}</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div v-if="known !== 'distance'" class="hy-field hy-field--plain">
          <label for="pace-distance">{{ t("tools.pace.distance") }}</label>
          <input id="pace-distance" v-model="distance" class="hy-input" type="number" min="0.1" step="0.1" inputmode="decimal" />
        </div>
        <div v-if="known !== 'time'" class="hy-field hy-field--plain">
          <label for="pace-time">{{ t("tools.pace.time") }}</label>
          <input id="pace-time" v-model="time" class="hy-input" type="number" min="0.5" step="0.1" inputmode="decimal" />
        </div>
        <div v-if="known !== 'pace'" class="hy-field hy-field--plain">
          <label for="pace-pace">{{ t("tools.pace.pace") }}</label>
          <input id="pace-pace" v-model="pace" class="hy-input" type="text" inputmode="decimal" spellcheck="false" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.pace.distance") }}</dt>
        <dd class="hy-code">{{ result.distance }}</dd>
        <dt>{{ t("tools.pace.time") }}</dt>
        <dd class="hy-code">{{ result.timeMin }}</dd>
        <dt>{{ t("tools.pace.pace") }}</dt>
        <dd class="hy-code">{{ result.paceText }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
