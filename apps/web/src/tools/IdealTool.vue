<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { idealWeight } from "@haoyang/life-tools";

const { t } = useI18n();

const cm = ref("170");
const sex = ref<"male" | "female">("male");

const result = computed(() => {
  try {
    const value = idealWeight(Number(cm.value), sex.value);
    return {
      ok: true as const,
      broca: value.broca.toFixed(1),
      range: `${value.bmiLow.toFixed(1)} – ${value.bmiHigh.toFixed(1)} kg`,
      who: `${value.bmiWho.toFixed(1)} kg`,
    };
  } catch {
    return { ok: false as const, error: t("tools.ideal.invalid") };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.ideal.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="ideal-cm">{{ t("tools.ideal.height") }}</label>
          <input id="ideal-cm" v-model="cm" class="hy-input" type="number" min="80" max="250" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="ideal-sex">{{ t("tools.ideal.sex") }}</label>
          <select id="ideal-sex" v-model="sex" class="hy-select">
            <option value="male">{{ t("tools.ideal.male") }}</option>
            <option value="female">{{ t("tools.ideal.female") }}</option>
          </select>
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ result.error }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.ideal.broca") }}</dt>
        <dd class="hy-code">{{ result.broca }} kg</dd>
        <dt>{{ t("tools.ideal.bmiRange") }}</dt>
        <dd class="hy-code">{{ result.range }}</dd>
        <dt>{{ t("tools.ideal.bmiWho") }}</dt>
        <dd class="hy-code">{{ result.who }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
