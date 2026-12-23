<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { waistHip } from "@haoyang/life-tools";

const { t } = useI18n();

const sex = ref<"male" | "female">("female");
const waist = ref("72");
const hip = ref("96");

const result = computed(() => {
  try {
    const value = waistHip({ sex: sex.value, waist: Number(waist.value), hip: Number(hip.value) });
    return { ok: true as const, ratio: value.ratio.toFixed(2), band: t(`tools.whr.${value.band}`) };
  } catch {
    return { ok: false as const, error: t("tools.whr.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.whr.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="whr-sex">{{ t("tools.whr.sex") }}</label>
          <select id="whr-sex" v-model="sex" class="hy-select">
            <option value="female">{{ t("tools.whr.female") }}</option>
            <option value="male">{{ t("tools.whr.male") }}</option>
          </select>
        </div>
        <div class="hy-field hy-field--plain">
          <label for="whr-waist">{{ t("tools.whr.waist") }}</label>
          <input id="whr-waist" v-model="waist" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="whr-hip">{{ t("tools.whr.hip") }}</label>
          <input id="whr-hip" v-model="hip" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.whr.ratio") }}</dt>
        <dd class="hy-code">{{ result.ratio }}</dd>
        <dt>{{ t("tools.whr.band") }}</dt>
        <dd>{{ result.band }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
