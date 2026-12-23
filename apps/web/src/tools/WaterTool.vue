<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { dailyWater } from "@haoyang/life-tools";

const { t } = useI18n();

const kg = ref("70");
const extra = ref(false);

const result = computed(() => {
  try {
    return { ok: true as const, ...dailyWater(Number(kg.value), extra.value) };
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
      <p class="hy-note">{{ t("tools.water.hint") }}</p>
      <div class="hy-field hy-field--plain">
        <label for="water-kg">{{ t("tools.water.kg") }}</label>
        <input id="water-kg" v-model="kg" class="hy-input" type="number" min="20" max="250" step="0.5" inputmode="decimal" />
      </div>
      <label class="hy-check">
        <input v-model="extra" type="checkbox" />
        <span>{{ t("tools.water.extra") }}</span>
      </label>
      <p v-if="!result.ok" class="hy-error" role="alert">{{ t("tools.water.invalid") }}</p>
    </section>

    <section class="hy-panel">
      <div class="hy-panel__head">
        <h2>{{ t("common.tool.output") }}</h2>
      </div>
      <dl v-if="result.ok" class="hy-kv">
        <dt>{{ t("tools.water.ml") }}</dt>
        <dd class="hy-code">{{ result.ml }} ml</dd>
        <dt>{{ t("tools.water.cups") }}</dt>
        <dd class="hy-code">{{ result.cups.toFixed(1) }}</dd>
      </dl>
      <p v-else class="hy-note">—</p>
    </section>
  </div>
</template>
