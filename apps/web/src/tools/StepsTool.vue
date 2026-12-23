<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { stepStats } from "@haoyang/life-tools";

const { t } = useI18n();

const steps = ref("8000");
const stride = ref("70");
const kg = ref("65");

const result = computed(() => {
  try {
    const value = stepStats({ steps: Number(steps.value), stride: Number(stride.value), kg: Number(kg.value) });
    return { ok: true as const, km: value.km.toFixed(2), kcal: value.kcal.toFixed(0) };
  } catch {
    return { ok: false as const };
  }
});
</script>

<template>
  <div class="tool-grid">
    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.input") }}</h2>
      </div>
      <p class="hy-note">{{ t("tools.steps.hint") }}</p>
      <div class="hy-form-row">
        <div class="hy-field hy-field--plain">
          <label for="steps-count">{{ t("tools.steps.steps") }}</label>
          <input id="steps-count" v-model="steps" class="hy-input" type="number" min="100" max="100000" step="100" inputmode="numeric" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="steps-stride">{{ t("tools.steps.stride") }}</label>
          <input id="steps-stride" v-model="stride" class="hy-input" type="number" min="30" max="120" step="1" inputmode="decimal" />
        </div>
        <div class="hy-field hy-field--plain">
          <label for="steps-kg">{{ t("tools.steps.kg") }}</label>
          <input id="steps-kg" v-model="kg" class="hy-input" type="number" min="30" max="200" step="0.5" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ t("tools.steps.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.steps.km") }}</dt>
        <dd class="hy-code">{{ result.km }}</dd>
        <dt>{{ t("tools.steps.kcal") }}</dt>
        <dd class="hy-code">{{ result.kcal }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
