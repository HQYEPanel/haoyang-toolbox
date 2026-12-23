<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { bodyFatNavy } from "@haoyang/life-tools";

const { t } = useI18n();

const sex = ref<"male" | "female">("male");
const height = ref("175");
const waist = ref("85");
const neck = ref("38");
const hip = ref("95");

const result = computed(() => {
  try {
    const value = bodyFatNavy({
      sex: sex.value,
      height: Number(height.value),
      waist: Number(waist.value),
      neck: Number(neck.value),
      hip: Number(hip.value),
    });
    return { ok: true as const, value: value.toFixed(1) };
  } catch {
    return { ok: false as const, error: t("tools.bodyfat.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.bodyfat.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="bodyfat-sex">{{ t("tools.bodyfat.sex") }}</label>
        <select id="bodyfat-sex" v-model="sex" class="hy-select">
          <option value="male">{{ t("tools.tdee.male") }}</option>
          <option value="female">{{ t("tools.tdee.female") }}</option>
        </select>
      </div>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="bodyfat-height">{{ t("tools.bodyfat.height") }}</label>
          <input id="bodyfat-height" v-model="height" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bodyfat-waist">{{ t("tools.bodyfat.waist") }}</label>
          <input id="bodyfat-waist" v-model="waist" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="bodyfat-neck">{{ t("tools.bodyfat.neck") }}</label>
          <input id="bodyfat-neck" v-model="neck" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
        <div v-if="sex === 'female'" class="hy-field hy-field--plain">
          <label for="bodyfat-hip">{{ t("tools.bodyfat.hip") }}</label>
          <input id="bodyfat-hip" v-model="hip" class="hy-input" type="number" step="0.1" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.bodyfat.name") }}</dt>
        <dd class="hy-code">{{ result.value }}%</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
